/**
 * Web Bluetooth: подключение к замку и запись команды.
 *
 * Открывается в Bluefy (на iOS) или в Chrome (Android/desktop).
 *
 *   1. requestDevice  — выбор устройства (по умолчанию все рядом, опционально
 *                       фильтр по сервису fff0);
 *   2. gatt.connect() → getPrimaryService(fff0) → getCharacteristic(fff2);
 *   3. запись чанками по 20 байт (безопасно для MTU 23);
 *   4. при успехе — лог «на сервер» (замокан печатью).
 */

import {
  DEVICE_SERVICE_UUID,
  DEVICE_WRITE_UUID,
  DEVICE_NOTIFY_UUID,
  buildCommand,
  isValidId,
  isValidPassword,
  maskCommand,
  b64urlDecode,
} from '../shared/command.js';
import { logToServer } from '../shared/logger.js';

const $ = (id) => document.getElementById(id);

const CHUNK_SIZE = 20;
const CHUNK_DELAY_MS = 40;
const LOG_LIMIT = 120;
const TERMINATORS = { none: '', lf: '\n', crlf: '\r\n' };

const state = {
  payload: null, // { id, cmd }
  device: null,
  writeChar: null,
  notifyChar: null,
  notifications: [],
  busy: false,
  revealed: false,
};

init();

/* ── Инициализация ─────────────────────────────────────────────────── */

function init() {
  readPayloadFromUrl();

  const supported = typeof navigator !== 'undefined' && 'bluetooth' in navigator;
  $('btBadge').textContent = supported ? 'Web Bluetooth' : 'Нет Web Bluetooth';
  $('btBadge').classList.toggle('badge--warn', !supported);
  if (!supported) $('unsupported').hidden = false;

  if (state.payload) {
    $('manualCard').hidden = true;
    $('sendBtn').disabled = false;
  } else {
    $('manualCard').hidden = false;
    $('sendBtn').disabled = true;
    addLog('В ссылке нет команды — соберите её вручную.', 'warn');
  }

  renderCommand();
  bind();
  addLog(
    supported
      ? 'Готово. Нажмите «Подключиться и отправить» и выберите замок в списке.'
      : 'Web Bluetooth недоступен — откройте страницу в Bluefy.',
    supported ? 'info' : 'warn'
  );
}

function readPayloadFromUrl() {
  const params = new URLSearchParams(location.search);

  // Вариант из Mini App: ?p=<base64url(JSON)>
  const encoded = params.get('p');
  if (encoded) {
    try {
      const data = JSON.parse(b64urlDecode(encoded));
      if (data && typeof data.cmd === 'string' && data.cmd) {
        state.payload = { id: String(data.id || ''), cmd: data.cmd };
        return;
      }
    } catch {
      /* покажем ручной ввод */
    }
  }

  // Отладочный вариант: ?id=…&pw=…
  const id = params.get('id');
  const password = params.get('pw');
  if (id && password && isValidId(id) && isValidPassword(password)) {
    state.payload = { id, cmd: buildCommand({ id, password }) };
  }
}

function bind() {
  $('sendBtn').addEventListener('click', () => connectAndSend({ mode: 'all' }));
  $('allBtn').addEventListener('click', () => connectAndSend({ mode: 'service' }));
  $('retryBtn').addEventListener('click', () => connectAndSend({ reuseDevice: true }));
  $('discBtn').addEventListener('click', disconnect);
  $('mBuild').addEventListener('click', buildManualPayload);
  $('revealBtn').addEventListener('click', toggleReveal);
  $('copyLinkBtn').addEventListener('click', () =>
    copyText(location.href, 'Ссылка скопирована')
  );
  $('clearLog').addEventListener('click', () => {
    $('log').textContent = '';
  });
}

/* ── Ручной режим ──────────────────────────────────────────────────── */

function buildManualPayload() {
  const id = $('mId').value.trim();
  const password = $('mPw').value;

  if (!isValidId(id)) {
    return showManualError('ID: латиница, цифры, точка, дефис, подчёркивание — до 32 символов.');
  }
  if (!isValidPassword(password)) {
    return showManualError('Пароль: печатные ASCII-символы без пробелов, до 64 знаков.');
  }

  $('mError').hidden = true;
  state.payload = { id, cmd: buildCommand({ id, password }) };
  $('manualCard').hidden = true;
  $('sendBtn').disabled = false;
  renderCommand();
  addLog(`Команда собрана: ${maskCommand(state.payload.cmd)}`);
}

function showManualError(message) {
  const el = $('mError');
  el.textContent = message;
  el.hidden = false;
}

/* ── Основной сценарий ─────────────────────────────────────────────── */

async function connectAndSend({ mode = 'all', reuseDevice = false } = {}) {
  if (state.busy) return;
  if (!state.payload) {
    addLog('Нет команды для отправки.', 'err');
    return;
  }
  if (!(typeof navigator !== 'undefined' && 'bluetooth' in navigator)) {
    $('unsupported').hidden = false;
    addLog('Web Bluetooth недоступен в этом браузере.', 'err');
    return;
  }

  const payload = state.payload;
  state.busy = true;
  state.notifications = [];
  resetSteps();
  hideResult();
  setBusyUI(true);

  try {
    /* 1. Устройство */
    let device = state.device;
    if (!reuseDevice || !device) {
      setStep(0, 'active');
      addLog('Запрос устройства через Web Bluetooth…');

      const options =
        mode === 'service'
          ? {
              filters: [{ services: [DEVICE_SERVICE_UUID] }],
              optionalServices: [DEVICE_SERVICE_UUID],
            }
          : { acceptAllDevices: true, optionalServices: [DEVICE_SERVICE_UUID] };

      device = await navigator.bluetooth.requestDevice(options);
      state.device = device;
      state.device.addEventListener('gattserverdisconnected', onDisconnected);
    }

    addLog(`Устройство: ${device.name || '(без имени)'} · ${device.id}`);
    setStep(0, 'done');

    /* 2. Сервис и характеристика */
    setStep(1, 'active');
    addLog('Подключение к GATT…');
    const server = device.gatt.connected ? device.gatt : await device.gatt.connect();

    const service = await server.getPrimaryService(DEVICE_SERVICE_UUID);
    addLog('Сервис fff0 найден');
    const writeChar = await service.getCharacteristic(DEVICE_WRITE_UUID);
    state.writeChar = writeChar;
    addLog('Характеристика записи fff2 найдена');
    setStep(1, 'done');

    await trySubscribe(service);

    /* 3. Запись */
    setStep(2, 'active');
    await writeCommand(payload.cmd);
    setStep(2, 'done');

    /* 4. Лог на сервер */
    await reportSuccess();
    showResult(
      'success',
      'Команда отправлена',
      'Запись в fff2 завершена. Лог отправлен на сервер (мок: print в консоли).'
    );
    $('retryBtn').hidden = false;
    $('discBtn').hidden = false;
    addLog('Успех: команда записана.', 'ok');
  } catch (err) {
    await reportFailure(err);
    showResult('error', errorTitle(err), errorText(err));
    addLog(`Ошибка: ${err && err.name ? err.name : 'Error'} — ${err && err.message}`, 'err');
  } finally {
    state.busy = false;
    setBusyUI(false);
  }
}

async function trySubscribe(service) {
  try {
    const notifyChar = await service.getCharacteristic(DEVICE_NOTIFY_UUID);
    state.notifyChar = notifyChar;

    const props = notifyChar.properties || {};
    if (props.notify === false && props.indicate === false) {
      addLog('fff3 без notify/indicate — ответы устройства не слушаем.', 'warn');
      return;
    }

    await notifyChar.startNotifications();
    notifyChar.addEventListener('characteristicvaluechanged', onNotify);
    addLog('Подписка на fff3 включена');
  } catch (err) {
    addLog(`Уведомления fff3 недоступны: ${err.message || err}`, 'warn');
  }
}

async function writeCommand(command) {
  const terminator = TERMINATORS[$('terminator').value] || '';
  const text = command + terminator;
  const bytes = new TextEncoder().encode(text);
  const char = state.writeChar;

  if (!char) throw new Error('Характеристика записи не инициализирована');

  const props = char.properties || {};
  const withResponse = props.write === true;

  addLog(
    `Команда: ${maskCommand(command)}${terminator ? ` + ${termLabel(terminator)}` : ''}`
  );
  addLog(
    `Запись ${bytes.length} байт чанками по ${CHUNK_SIZE}` +
      (withResponse ? ' (с ответом)' : ' (без ответа)')
  );
  logHex('→', bytes);

  for (let offset = 0; offset < bytes.length; offset += CHUNK_SIZE) {
    const chunk = bytes.slice(offset, offset + CHUNK_SIZE);

    if (withResponse && typeof char.writeValueWithResponse === 'function') {
      await char.writeValueWithResponse(chunk);
    } else if (typeof char.writeValueWithoutResponse === 'function') {
      await char.writeValueWithoutResponse(chunk);
    } else {
      await char.writeValue(chunk);
    }

    addLog(`→ ${offset}–${offset + chunk.length - 1}: ${toHex(chunk)}`);
    if (offset + CHUNK_SIZE < bytes.length) await sleep(CHUNK_DELAY_MS);
  }

  addLog('Все чанки записаны в fff2');
}

/* ── Обработчики BLE ───────────────────────────────────────────────── */

function onNotify(event) {
  const value = event.target.value;
  const bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  const hex = toHex(bytes);
  let ascii = '';
  try {
    ascii = new TextDecoder().decode(bytes);
  } catch {
    /* не текст */
  }

  state.notifications.push({ hex, ascii });
  addLog(`← ${hex}${ascii ? `  «${ascii.replace(/\s+$/, '')}»` : ''}`, 'in');
}

function onDisconnected() {
  $('discBtn').hidden = true;
  addLog('Соединение с устройством потеряно.', 'warn');
  if (!state.busy) {
    addLog('Нажмите «Повторить отправку», чтобы переподключиться.', 'warn');
  }
}

function disconnect() {
  try {
    if (state.device && state.device.gatt && state.device.gatt.connected) {
      state.device.gatt.disconnect();
    }
  } catch {
    /* уже отключены */
  }
  $('discBtn').hidden = true;
}

/* ── Лог «на сервер» (мок) ─────────────────────────────────────────── */

async function reportSuccess() {
  const payload = state.payload;
  const device = state.device;

  await logToServer({
    event: 'command_sent',
    status: 'success',
    id: payload.id,
    command: maskCommand(payload.cmd),
    deviceName: device ? device.name || null : null,
    deviceId: device ? device.id || null : null,
    service: DEVICE_SERVICE_UUID,
    characteristic: DEVICE_WRITE_UUID,
    terminator: $('terminator').value,
    notifications: state.notifications.map((item) => item.hex),
  });
}

async function reportFailure(err) {
  const payload = state.payload;

  await logToServer({
    event: 'command_failed',
    status: 'failed',
    id: payload ? payload.id : null,
    command: payload ? maskCommand(payload.cmd) : null,
    deviceName: state.device ? state.device.name || null : null,
    errorName: err && err.name ? err.name : 'Error',
    errorMessage: err && err.message ? err.message : String(err),
  });
}

/* ── Результат и ошибки ────────────────────────────────────────────── */

function showResult(kind, title, text) {
  const box = $('result');
  box.className = `result result--${kind}`;
  box.hidden = false;
  box.textContent = '';

  const heading = document.createElement('h2');
  heading.textContent = title;

  const paragraph = document.createElement('p');
  paragraph.textContent = text;

  box.append(heading, paragraph);

  if (kind === 'success') {
    const note = document.createElement('p');
    note.className = 'small';
    note.textContent =
      'Можно вернуться в Telegram. Для повторной отправки — «Повторить отправку».';
    box.append(note);
  }
}

function hideResult() {
  $('result').hidden = true;
}

function errorTitle(err) {
  switch (err && err.name) {
    case 'NotFoundError':
      return 'Устройство не выбрано';
    case 'SecurityError':
      return 'Нет доступа к Bluetooth';
    case 'NetworkError':
      return 'Не удалось подключиться';
    case 'NotSupportedError':
      return 'Web Bluetooth не поддерживается';
    case 'InvalidStateError':
      return 'Bluetooth выключен';
    default:
      return 'Ошибка отправки';
  }
}

function errorText(err) {
  const hints = {
    NotFoundError: 'В диалоге выбора нет замка или вы его закрыли. Замок должен быть рядом и включён.',
    SecurityError: 'Разрешите доступ к Bluetooth для Bluefy в настройках iOS.',
    NetworkError:
      'Замок вне зоны, уже подключён к другому телефону или выключен. Подойдите ближе и повторите.',
    NotSupportedError: 'Откройте страницу в Bluefy — только он даёт Web Bluetooth на iOS.',
    InvalidStateError: 'Включите Bluetooth в настройках iOS и попробуйте снова.',
  };
  const message = err && err.message ? err.message : String(err);
  const hint = hints[err && err.name];
  return `${hint ? hint + ' ' : ''}(${message})`;
}

/* ── UI-хелперы ────────────────────────────────────────────────────── */

function renderCommand() {
  const payload = state.payload;
  const cmd = payload ? payload.cmd : '';

  $('cmdPreview').textContent = cmd
    ? state.revealed
      ? cmd
      : maskCommand(cmd)
    : '—';
  $('metaId').textContent = payload && payload.id ? payload.id : '—';
}

function toggleReveal() {
  state.revealed = !state.revealed;
  $('revealBtn').textContent = state.revealed ? '🙈' : '👁';
  $('revealBtn').title = state.revealed ? 'Скрыть пароль' : 'Показать пароль';
  renderCommand();
}

function setStep(index, value) {
  const item = document.querySelectorAll('#steps li')[index];
  if (item) item.dataset.state = value;
}

function resetSteps() {
  document.querySelectorAll('#steps li').forEach((item) => {
    item.dataset.state = 'idle';
  });
}

function setBusyUI(busy) {
  $('sendBtn').disabled = busy || !state.payload;
  $('allBtn').disabled = busy;
  $('retryBtn').disabled = busy;
  $('sendBtn').textContent = busy ? 'Работаем…' : 'Подключиться и отправить';
}

function addLog(text, kind = 'info') {
  const list = $('log');
  const item = document.createElement('li');
  const time = new Date().toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  item.textContent = `${time}  ${text}`;
  if (kind === 'warn') item.className = 't-warn';
  else if (kind === 'err') item.className = 't-err';
  else if (kind === 'in') item.className = 't-in';
  else if (kind === 'ok') item.style.color = '#7dd3a8';

  list.appendChild(item);
  while (list.children.length > LOG_LIMIT) list.firstElementChild.remove();
  list.scrollTop = list.scrollHeight;
}

function logHex(prefix, bytes) {
  const hex = toHex(bytes);
  addLog(`${prefix} ${hex}`);
}

function toHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(' ');
}

function termLabel(terminator) {
  return terminator === '\r\n' ? 'CRLF' : 'LF';
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function copyText(text, okMessage) {
  const toast = $('toast');
  const show = (message) => {
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(show.timer);
    show.timer = setTimeout(() => {
      toast.hidden = true;
    }, 2200);
  };

  try {
    await navigator.clipboard.writeText(text);
    show(okMessage);
    return;
  } catch {
    /* fallback ниже */
  }

  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  try {
    document.execCommand('copy');
    show(okMessage);
  } catch {
    show('Не удалось скопировать');
  } finally {
    area.remove();
  }
}
