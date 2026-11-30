/**
 * Telegram Mini App.
 *
 *   QR  →  ID
 *   пароль (вручную)
 *   (ID,1,001,ELOCK,5,1,PASSWORD)
 *   →  переходник /go/  →  bluefy://open?url=<BLE-страница с командой>
 *
 * Сама отправка в BLE происходит уже в Bluefy (/ble/), потому что Telegram
 * WebView не даёт Web Bluetooth. Лог «на сервер» — замокан печатью.
 */

import {
  buildCommand,
  extractDeviceId,
  isValidId,
  isValidPassword,
  maskCommand,
  b64urlEncode,
} from '../shared/command.js';
import { logToServer } from '../shared/logger.js';

const $ = (id) => document.getElementById(id);

const tg = (window.Telegram && window.Telegram.WebApp) || null;
const inTelegram = Boolean(tg && tg.platform && tg.platform !== 'unknown');

const idInput = $('deviceId');
const pwInput = $('password');
const sendBtn = $('sendBtn');
const overlay = $('overlay');

const LOG_LIMIT = 8;
let busy = false;
let toastTimer = null;

/* ── Telegram ──────────────────────────────────────────────────────── */

if (inTelegram) {
  try {
    tg.ready();
    tg.expand();
    if (tg.isVersionAtLeast && tg.isVersionAtLeast('6.9')) {
      tg.setHeaderColor('secondary_bg_color');
    }
  } catch {
    /* старые клиенты — не критично */
  }

  // Резервный канал: на части клиентов текст QR приходит только событием.
  try {
    tg.onEvent('qrTextReceived', (event) => {
      const text = event && event.data != null ? event.data : event;
      if (typeof text === 'string' && text.trim()) applyScannedText(text);
    });
  } catch {
    /* событие недоступно */
  }
}

$('envBadge').textContent = inTelegram ? `Telegram · ${tg.platform}` : 'Браузер';

/* ── Восстановление ID после камеры-фолбэка / ?id= ─────────────────── */

const scannedId = sessionStorage.getItem('bluefy.scannedId');
if (scannedId) {
  sessionStorage.removeItem('bluefy.scannedId');
  idInput.value = scannedId;
}

const queryId = new URLSearchParams(location.search).get('id');
if (queryId && !idInput.value) idInput.value = queryId;

/* ── QR ────────────────────────────────────────────────────────────── */

$('scanBtn').addEventListener('click', scanQr);

function scanQr() {
  const hasNativeScanner =
    inTelegram &&
    typeof tg.showScanQrPopup === 'function' &&
    (!tg.isVersionAtLeast || tg.isVersionAtLeast('6.4'));

  if (hasNativeScanner) {
    try {
      tg.showScanQrPopup({ text: 'Наведите камеру на QR-код устройства' }, (text) => {
        if (!text) return false; // пусто — продолжаем сканировать
        applyScannedText(text);
        return true; // закрыть попап
      });
      return;
    } catch {
      /* упадём в камеру */
    }
  }

  location.href = 'scanner.html';
}

function applyScannedText(text) {
  const id = extractDeviceId(text);
  if (!id) {
    showError('idError', `В QR-коде не нашёлся ID: «${String(text).slice(0, 48)}»`);
    return;
  }
  idInput.value = id;
  clearError('idError');
  refresh();
  toast(`ID: ${id}`);
}

/* ── Валидация и предпросмотр ──────────────────────────────────────── */

idInput.addEventListener('input', refresh);
pwInput.addEventListener('input', refresh);

$('togglePw').addEventListener('click', () => {
  const hidden = pwInput.type === 'password';
  pwInput.type = hidden ? 'text' : 'password';
  $('togglePw').textContent = hidden ? '🙈' : '👁';
  $('togglePw').title = hidden ? 'Скрыть пароль' : 'Показать пароль';
});

function refresh() {
  const id = idInput.value.trim();
  const password = pwInput.value;
  const idOk = isValidId(id);
  const passwordOk = isValidPassword(password);

  if (id && !idOk) {
    showError('idError', 'ID: латиница, цифры, точка, дефис, подчёркивание — до 32 символов.');
  } else {
    clearError('idError');
  }

  if (password && !passwordOk) {
    showError('pwError', 'Пароль: печатные ASCII-символы без пробелов, до 64 знаков.');
  } else {
    clearError('pwError');
  }

  $('commandPreview').textContent =
    idOk && passwordOk
      ? maskCommand(buildCommand({ id, password }))
      : `(${id || 'ID'},1,001,ELOCK,5,1,••••••)`;

  sendBtn.disabled = !(idOk && passwordOk) || busy;
}

/* ── Отправка в Bluefy ─────────────────────────────────────────────── */

sendBtn.addEventListener('click', handleSend);

async function handleSend() {
  const id = idInput.value.trim();
  const password = pwInput.value;

  if (!isValidId(id) || !isValidPassword(password)) {
    refresh();
    return;
  }
  if (busy) return;

  busy = true;
  sendBtn.disabled = true;
  sendBtn.textContent = 'Готовим переход…';

  const command = buildCommand({ id, password });
  const masked = maskCommand(command);

  const bleUrl = new URL('../ble/', location.href);
  bleUrl.searchParams.set('p', b64urlEncode(JSON.stringify({ id, cmd: command })));

  const goUrl = new URL('../go/', location.href);
  goUrl.searchParams.set('u', bleUrl.toString());

  addLog('info', `Команда: ${masked}`);
  addLog('info', 'Передаём в Bluefy…');

  // Не ждём: fetch идёт с keepalive и переживёт переход.
  logToServer({
    event: 'handoff_to_bluefy',
    status: 'handoff',
    id,
    command: masked,
    platform: inTelegram ? tg.platform : 'web',
  });

  showOverlay(goUrl, bleUrl);
  openInBluefy(goUrl);

  busy = false;
  sendBtn.textContent = 'Отправить в Bluefy';
  refresh();
}

function openInBluefy(goUrl) {
  const url = goUrl.toString();
  if (inTelegram && typeof tg.openLink === 'function') {
    try {
      tg.openLink(url, { try_instant_view: false });
      return;
    } catch {
      /* падаем в обычную навигацию */
    }
  }
  location.href = url;
}

function showOverlay(goUrl, bleUrl) {
  const deepLink = `bluefy://open?url=${encodeURIComponent(bleUrl.toString())}`;

  $('overlayText').textContent = inTelegram
    ? 'Сейчас откроется внешняя страница, которая запустит Bluefy. Подтвердите переход, если iOS спросит.'
    : 'Сейчас откроется страница-переходник и попробует запустить Bluefy.';

  $('reopenBtn').onclick = () => openInBluefy(goUrl);
  $('directBtn').href = deepLink; // прямой переход по схеме — с жестом пользователя
  $('copyDeepBtn').onclick = () => copyText(deepLink, 'Deep link Bluefy скопирован');
  $('copyUrlBtn').onclick = () => copyText(bleUrl.toString(), 'Ссылка на BLE-страницу скопирована');
  $('pageLink').href = bleUrl.toString();
  $('closeOverlay').onclick = () => {
    overlay.hidden = true;
  };

  overlay.hidden = false;
}

/* ── Мелкий UI ─────────────────────────────────────────────────────── */

function addLog(kind, message) {
  const list = $('logList');
  if (!list) return;

  const item = document.createElement('li');
  item.className = `log-item log-item--${kind}`;

  const time = document.createElement('span');
  time.className = 'log-time';
  time.textContent = new Date().toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const msg = document.createElement('span');
  msg.className = 'log-msg';
  msg.textContent = message;

  item.append(time, msg);
  list.prepend(item);
  while (list.children.length > LOG_LIMIT) list.lastElementChild.remove();
}

function showError(id, message) {
  const el = $(id);
  el.textContent = message;
  el.hidden = false;
}

function clearError(id) {
  const el = $(id);
  el.textContent = '';
  el.hidden = true;
}

function toast(message) {
  const el = $('toast');
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, 2200);
}

async function copyText(text, okMessage) {
  try {
    await navigator.clipboard.writeText(text);
    toast(okMessage);
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand('copy');
      toast(okMessage);
    } catch {
      toast('Не удалось скопировать');
    } finally {
      area.remove();
    }
  }
}

/* ── Старт ─────────────────────────────────────────────────────────── */

refresh();
addLog('info', 'Готово к работе');