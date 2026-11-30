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
import { sendSystemLog } from '../shared/systemLog.js';

const $ = (id) => document.getElementById(id);

const CHUNK_SIZE = 20;
const CHUNK_DELAY_MS = 40;
const ACK_TIMEOUT_MS = 2500;
const LOG_LIMIT = 120;
const TERMINATORS = { none: '', lf: '\n', crlf: '\r\n' };

/* Модели Jointech: имя замка обычно содержит ID, но с префиксом модели. */
const MODEL_PREFIXES = ['JT709A', 'JT709', 'JT701'];

const state = {
  payload: null, // { id, cmd, log }
  device: null,
  writeChar: null,
  notifyChar: null,
  notifications: [],
  frames: [],
  notifyBuffer: '',
  ack: null, // { status: 'ok' | 'rejected', frame }
  subscribed: false,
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
  $('sendBtn').textContent = sendLabel();
  bind();
  addLog(
    supported
      ? state.payload && state.payload.id
        ? `Готово. «Подключиться к ${state.payload.id}» откроет окно с фильтром по ID.`
        : 'Готово. Соберите команду и подключитесь к замку.'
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
        state.payload = {
          id: String(data.id || ''),
          cmd: data.cmd,
          log: data.log || null,
        };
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
    state.payload = { id, cmd: buildCommand({ id, password }), log: null };
  }
}

function bind() {
  $('sendBtn').addEventListener('click', () => connectAndSend({ mode: 'filtered' }));
  $('allBtn').addEventListener('click', () => connectAndSend({ mode: 'all' }));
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
  state.payload = { id, cmd: buildCommand({ id, password }), log: null };
  $('manualCard').hidden = true;
  $('sendBtn').disabled = false;
  $('sendBtn').textContent = sendLabel();
  renderCommand();
  addLog(`Команда собрана: ${maskCommand(state.payload.cmd)}`);
}

function showManualError(message) {
  const el = $('mError');
  el.textContent = message;
  el.hidden = false;
}

/* ── Основной сценарий ─────────────────────────────────────────────── */

async function connectAndSend({ mode = 'filtered', reuseDevice = false } = {}) {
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
  state.frames = [];
  state.notifyBuffer = '';
  state.ack = null;
  state.subscribed = false;
  resetSteps();
  hideResult();
  setBusyUI(true);

  try {
    /* 1. Устройство */
    let device = state.device;
    if (!reuseDevice || !device) {
      setStep(0, 'active');

      // Web Bluetooth обязан показать системное окно выбора: скрипт не может
      // подключиться сам. Но filters сужают список до нужного замка.
      const useFilters = mode === 'filtered' && payload.id;
      if (useFilters) {
        addLog(`Окно выбора с фильтром по ID ${payload.id}…`);
      } else {
        addLog('Окно выбора: все BLE-устройства рядом…');
      }

      const options = useFilters
        ? { filters: buildFilters(payload.id), optionalServices: [DEVICE_SERVICE_UUID] }
        : { acceptAllDevices: true, optionalServices: [DEVICE_SERVICE_UUID] };

      device = await navigator.bluetooth.requestDevice(options);
      state.device = device;
      state.device.addEventListener('gattserverdisconnected', onDisconnected);
    }

    const deviceName = device.name || '';
    addLog(`Устройство: ${deviceName || '(без имени)'} · ${device.id}`);
    if (payload.id && deviceName && !deviceName.toUpperCase().includes(payload.id.toUpperCase())) {
      addLog(
        `Имя устройства не содержит ID ${payload.id}. Проверьте, что выбран нужный замок.`,
        'warn'
      );
    }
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

    /* 4. Ответ замка по fff3 (как ResponseParser в нативном приложении) */
    const ack = await waitForAck(ACK_TIMEOUT_MS);
    $('retryBtn').hidden = false;
    $('discBtn').hidden = false;

    if (ack && ack.status === 'rejected') {
      await reportRejected(ack);
      showResult(
        'error',
        'Замок отклонил команду',
        `Ответ устройства: ${ack.frame}. Проверьте пароль.`
      );
      addLog('Замок ответил ошибкой — вероятно, неверный пароль.', 'err');
    } else {
      await reportSuccess(ack);
      showResult(
        'success',
        'Команда отправлена',
        ack
          ? `Замок подтвердил выполнение: ${ack.frame}. Лог отправлен на сервер (мок: print).`
          : 'Запись в fff2 завершена, ответ от замка не получен. Лог отправлен на сервер (мок: print).'
      );
      addLog('Успех: команда записана.', 'ok');
    }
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
  // Повторная отправка переиспользует устройство: снимаем старую подписку,
  // чтобы не дублировать обработчик и уведомления в журнале.
  if (state.notifyChar) {
    try {
      state.notifyChar.removeEventListener('characteristicvaluechanged', onNotify);
    } catch {
      /* ignore */
    }
    try {
      await state.notifyChar.stopNotifications();
    } catch {
      /* уже отключены */
    }
    state.notifyChar = null;
    state.subscribed = false;
  }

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
    state.subscribed = true;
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
  const canWithResponse =
    props.write === true && typeof char.writeValueWithResponse === 'function';

  addLog(
    `Команда: ${maskCommand(command)}${terminator ? ` + ${termLabel(terminator)}` : ''}`
  );
  addLog(`Байт: ${bytes.length}`);

  // 1) Пробуем записать кадр целиком — как нативное приложение, которое
  //    делает один writeCharacteristic. Браузер сам разобьёт long write
  //    по MTU, а замок получит один цельный кадр.
  if (canWithResponse) {
    try {
      await char.writeValueWithResponse(bytes);
      addLog(`→ ${bytes.length} Б одной записью (с ответом)`);
      logHex('→', bytes);
      return;
    } catch (err) {
      addLog(
        `Запись целиком не прошла (${err.message || err}), перехожу на чанки.`,
        'warn'
      );
    }
  }

  // 2) Фолбэк: чанки по 20 байт (безопасно при MTU 23).
  const withResponse = props.write === true;
  addLog(
    `Запись чанками по ${CHUNK_SIZE}` +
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
  let chunk = '';
  try {
    chunk = new TextDecoder().decode(bytes);
  } catch {
    /* не текст */
  }

  state.notifications.push({ hex, ascii: chunk });
  addLog(`← ${hex}${chunk ? `  «${chunk.replace(/\s+$/, '')}»` : ''}`, 'in');

  // Склеиваем куски в кадр (...) — порт takeBleFrame() из BleFrameAssembler.kt.
  state.notifyBuffer += chunk;
  let frame = takeFrame();
  while (frame !== null) {
    state.frames.push(frame);
    addLog(`← кадр: ${frame}`, 'in');
    noteFrame(frame);
    frame = takeFrame();
  }
}

function onDisconnected() {
  if (state.notifyChar) {
    try {
      state.notifyChar.removeEventListener('characteristicvaluechanged', onNotify);
    } catch {
      /* ignore */
    }
  }
  state.notifyChar = null;
  state.subscribed = false;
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

async function reportSuccess(ack) {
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
    ack: ack ? ack.status : 'none',
    ackFrame: ack ? ack.frame : null,
    frames: state.frames,
    notifications: state.notifications.map((item) => item.hex),
  });

  // Системный лог Stigma Driver — тот же контракт, что в Android-приложении.
  // Уходит только при успешной записи (как SendBluetoothCommandUseCase).
  const logConfig = state.payload ? state.payload.log : null;
  if (!logConfig) {
    addLog('Системный лог: нет контекста, только print', 'warn');
    return;
  }

  const result = await sendSystemLog({
    type: logConfig.type || null,
    deviceId: payload.id,
    shipmentId: logConfig.shipmentId ?? null,
    apiBase: logConfig.apiBase,
    token: logConfig.token,
  });

  if (result.sent && result.ok) {
    addLog(`Системный лог отправлен (HTTP ${result.status})`, 'ok');
  } else if (result.sent) {
    addLog(`Системный лог: сервер ответил HTTP ${result.status}`, 'warn');
  } else if (result.skipped) {
    addLog(`Системный лог: мок (${result.reason})`, 'warn');
  } else {
    addLog('Системный лог: ошибка сети', 'warn');
  }
}

async function reportRejected(ack) {
  const payload = state.payload;
  const device = state.device;

  await logToServer({
    event: 'command_rejected',
    status: 'failed',
    id: payload.id,
    command: maskCommand(payload.cmd),
    deviceName: device ? device.name || null : null,
    deviceId: device ? device.id || null : null,
    ack: 'rejected',
    ackFrame: ack.frame,
    frames: state.frames,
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
    NotFoundError:
      'В диалоге выбора нет замка или вы его закрыли. Замок должен быть рядом и включён. Если список пуст из-за фильтра (Bluefy на iOS иногда его не применяет) — нажмите «Показать все устройства».',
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
  $('sendBtn').textContent = busy ? 'Работаем…' : sendLabel();
}

function sendLabel() {
  const id = state.payload && state.payload.id;
  return id ? `Подключиться к ${id}` : 'Подключиться и отправить';
}

/**
 * Фильтры системного окна. Web Bluetooth умеет только name / namePrefix /
 * services / manufacturerData, поэтому:
 *   - ID в имени (Jointech: в Android-коде имя проверяется через contains);
 *   - префиксы моделей, если имя начинается с JT709A / JT709 / JT701;
 *   - сам сервис fff0, если устройство его анонсирует.
 * Topflytech кладёт IMEI в service data (AD type 0x16, UUID 0xDEAF/0xBEAF),
 * а фильтра по service data в Web Bluetooth нет — только «все устройства».
 */
function buildFilters(id) {
  const value = String(id).trim();
  const filters = [
    { name: value },
    { namePrefix: value },
    { namePrefix: value.toUpperCase() },
    { services: [DEVICE_SERVICE_UUID] },
    ...MODEL_PREFIXES.map((prefix) => ({ namePrefix: prefix })),
  ];

  const seen = new Set();
  return filters.filter((filter) => {
    const key = JSON.stringify(filter);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Достаёт из буфера первый завершённый кадр `(...)` (порт takeBleFrame). */
function takeFrame() {
  const start = state.notifyBuffer.indexOf('(');
  if (start < 0) {
    state.notifyBuffer = '';
    return null;
  }

  const end = state.notifyBuffer.indexOf(')', start);
  if (end < 0) {
    if (start > 0) state.notifyBuffer = state.notifyBuffer.slice(start);
    return null;
  }

  const frame = state.notifyBuffer.slice(start, end + 1);
  state.notifyBuffer = state.notifyBuffer.slice(end + 1);
  return frame;
}

/** Ответ на ELOCK: успех — кадр заканчивается на "0)" (как ResponseParser). */
function noteFrame(frame) {
  const trimmed = frame.trim();
  if (!/ELOCK\s*,\s*5/i.test(trimmed)) return;

  state.ack = {
    status: trimmed.endsWith('0)') ? 'ok' : 'rejected',
    frame: trimmed,
  };
}

async function waitForAck(timeoutMs) {
  if (!state.subscribed) return null;

  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (state.ack) return state.ack;
    await sleep(100);
  }
  return state.ack;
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
