/**
 * Минимальная BLE-страница: выбор устройства и отправка одной команды.
 *
 * Вся информация (тип ЭПУ, MAC/серийник, пароль с сервера, команда) приходит
 * в payload от Mini App. UI — одна кнопка и статус.
 */

import { b64urlDecode } from '../shared/command.js';
import { sendSystemLog } from '../shared/systemLog.js';
import {
  buildFilters,
  buildFrames,
  createAckParser,
  protocolFor,
  typeLabel,
} from './protocols.js';

const $ = (id) => document.getElementById(id);

const state = {
  payload: null,
  device: null,
  parser: null,
  busy: false,
  ack: null,
  ackResolve: null,
};

init();

/* ── Инициализация ─────────────────────────────────────────────────── */

function init() {
  bind();

  const supported = typeof navigator !== 'undefined' && 'bluetooth' in navigator;
  $('btBadge').textContent = supported ? 'Bluefy' : 'Нет Web Bluetooth';

  if (!supported) {
    $('unsupported').hidden = false;
  }

  const raw = new URLSearchParams(location.search).get('p');
  try {
    const data = raw ? JSON.parse(b64urlDecode(raw)) : null;
    if (!data || typeof data.type !== 'string' || !data.command) {
      throw new Error('empty payload');
    }
    state.payload = {
      type: data.type,
      commandId: String(data.commandId || ''),
      mac: String(data.mac || ''),
      password: String(data.password || ''),
      userId: String(data.userId || ''),
      command: data.command === 'WAKE_UP' ? 'WAKE_UP' : 'OPEN',
      log: data.log || null,
    };
  } catch {
    state.payload = null;
  }

  if (!state.payload) {
    $('deviceLine').textContent = 'Нет данных';
    setStatus('Ссылка не содержит команды. Откройте её из Telegram.', 'error');
    updateButtons();
    return;
  }

  const label = typeLabel(state.payload.type);
  const idLine = expectedNameLine(state.payload);
  $('deviceLine').textContent = idLine ? `${label} · ${idLine}` : label;

  setStatus('Готово к отправке');

  if (state.payload.command === 'OPEN' && !state.payload.password) {
    setStatus('Сервер не передал пароль для этого ЭПУ.', 'error');
  }

  updateButtons();
}

/** Что сверять с именем устройства в списке Bluefy. */
function expectedNameLine(payload) {
  if (payload.type === 'JOINTECH_709A' || payload.type === 'AGAT') {
    return payload.mac ? `MAC ${payload.mac}` : payload.commandId;
  }
  if (payload.type === 'TOPFLYTECH') {
    return payload.commandId ? `IMEI ${payload.commandId}` : '';
  }
  return payload.commandId ? `ID ${payload.commandId}` : '';
}

/**
 * Обе кнопки всегда на экране: если фильтр Bluefy показал чужое/одно
 * устройство, можно открыть полный список без фильтра.
 */
function updateButtons() {
  const hasBluetooth = typeof navigator !== 'undefined' && 'bluetooth' in navigator;
  const payloadReady =
    Boolean(state.payload) &&
    !(state.payload.command === 'OPEN' && !state.payload.password);
  const disabled = state.busy || !hasBluetooth || !payloadReady;

  $('sendBtn').disabled = disabled;
  $('allBtn').disabled = disabled;
}

function bind() {
  $('sendBtn').addEventListener('click', () => void run(false));
  $('allBtn').addEventListener('click', () => void run(true));
  $('copyLinkBtn').addEventListener('click', () => copyText(location.href));
}

/* ── Основной сценарий ─────────────────────────────────────────────── */

async function run(acceptAll) {
  if (!state.payload || state.busy) return;

  const protocol = protocolFor(state.payload.type);
  if (!protocol) {
    setStatus('Этот тип ЭПУ не поддерживается по Bluetooth.', 'error');
    return;
  }

  if (!navigator.bluetooth) {
    $('unsupported').hidden = false;
    setStatus('Откройте страницу в Bluefy.', 'error');
    return;
  }

  state.busy = true;
  state.ack = null;
  state.ackResolve = null;
  updateButtons();

  try {
    // «Список всех устройств» всегда открывает chooser заново, без фильтра.
    let device = acceptAll ? null : state.device;
    if (!device || !device.gatt || !device.gatt.connected) {
      setStatus('Запрос устройства…');
      const options = buildRequestOptions(protocol, state.payload, acceptAll);
      device = await navigator.bluetooth.requestDevice(options);
      state.device = device;
      device.addEventListener('gattserverdisconnected', () => {
        if (state.device === device) state.device = null;
      });
    }

    setStatus('Подключение…');
    const server = device.gatt.connected ? device.gatt : await device.gatt.connect();
    const service = await server.getPrimaryService(protocol.serviceUuid);
    const writeCharacteristic = await service.getCharacteristic(protocol.writeUuid);

    state.parser = createAckParser(state.payload.type);
    let notifyCharacteristic = null;
    try {
      notifyCharacteristic = await service.getCharacteristic(protocol.notifyUuid);
      await notifyCharacteristic.startNotifications();
      notifyCharacteristic.addEventListener('characteristicvaluechanged', onNotify);
    } catch {
      notifyCharacteristic = null;
    }

    setStatus('Отправка команды…');
    const frames = buildFrames(state.payload);
    for (const frame of frames) {
      await writeFrame(writeCharacteristic, frame);
    }

    const ack = notifyCharacteristic ? await waitForAck(2500) : null;

    if (ack && ack.status === 'rejected') {
      setStatus('Замок отклонил команду. Проверьте пароль.', 'error');
    } else {
      await sendLog(ack);
      setStatus(
        ack ? 'Готово: замок подтвердил команду' : 'Команда отправлена',
        'ok'
      );
      $('sendBtn').textContent = 'Отправить ещё раз';
    }
  } catch (error) {
    handleError(error);
  } finally {
    disconnect();
    state.busy = false;
    updateButtons();
  }
}

function buildRequestOptions(protocol, payload, acceptAll) {
  const optionalServices = [protocol.serviceUuid];
  const filters = acceptAll ? [] : buildFilters(payload, protocol);

  if (!filters.length) {
    return { acceptAllDevices: true, optionalServices };
  }
  return { filters, optionalServices };
}

/* ── Запись ────────────────────────────────────────────────────────── */

async function writeFrame(characteristic, bytes) {
  const properties = characteristic.properties || {};

  if (
    properties.write === true &&
    typeof characteristic.writeValueWithResponse === 'function'
  ) {
    try {
      await characteristic.writeValueWithResponse(bytes);
      return;
    } catch {
      /* переходим на чанки */
    }
  }

  if (typeof characteristic.writeValueWithoutResponse === 'function') {
    if (bytes.length <= 20) {
      await characteristic.writeValueWithoutResponse(bytes);
      return;
    }
    for (let offset = 0; offset < bytes.length; offset += 20) {
      await characteristic.writeValueWithoutResponse(bytes.slice(offset, offset + 20));
      await sleep(40);
    }
    return;
  }

  if (typeof characteristic.writeValueWithResponse === 'function') {
    await characteristic.writeValueWithResponse(bytes);
    return;
  }

  await characteristic.writeValue(bytes);
}

/* ── Ответы ────────────────────────────────────────────────────────── */

function onNotify(event) {
  const value = event.target.value;
  const bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);

  for (const result of state.parser ? state.parser.push(bytes) : []) {
    onParserResult(result);
  }
}

function onParserResult(result) {
  if (state.ack) return;
  if (result.status !== 'ok' && result.status !== 'rejected') return;

  state.ack = result;
  if (state.ackResolve) {
    const resolve = state.ackResolve;
    state.ackResolve = null;
    resolve(result);
  }
}

function waitForAck(timeoutMs) {
  if (state.ack) return Promise.resolve(state.ack);

  return new Promise((resolve) => {
    state.ackResolve = resolve;
    setTimeout(() => {
      if (state.ackResolve === resolve) {
        state.ackResolve = null;
        resolve(null);
      }
    }, timeoutMs);
  });
}

/* ── Лог на сервер ─────────────────────────────────────────────────── */

async function sendLog(ack) {
  const log = state.payload ? state.payload.log : null;
  if (!log) return;

  await sendSystemLog({
    type: log.type || null,
    deviceId: log.deviceId || state.payload.commandId,
    shipmentId: log.shipmentId ?? null,
    apiBase: log.apiBase,
    token: log.token,
  });

  if (ack) console.info('[ble] ack', ack);
}

/* ── Ошибки и мелочи ───────────────────────────────────────────────── */

function handleError(error) {
  const name = error && error.name;

  if (name === 'NotFoundError') {
    setStatus('Замок не выбран. Откройте «Список всех устройств».', 'error');
    return;
  }

  const messages = {
    SecurityError: 'Bluetooth запрещён. Разрешите доступ в настройках iOS.',
    NetworkError: 'Не удалось подключиться к замку.',
    NotSupportedError: 'Откройте страницу в Bluefy — там есть Web Bluetooth.',
    InvalidStateError: 'Bluetooth выключен. Включите его и повторите.',
  };

  setStatus(
    messages[name] || (error && error.message) || 'Ошибка отправки',
    'error'
  );
}

function setStatus(text, kind = '') {
  const element = $('status');
  element.textContent = text;
  if (kind) element.dataset.kind = kind;
  else delete element.dataset.kind;
}

function disconnect() {
  try {
    if (state.device && state.device.gatt && state.device.gatt.connected) {
      state.device.gatt.disconnect();
    }
  } catch {
    /* ignore */
  }
  state.device = null;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

let toastTimer = null;

function toast(message) {
  const element = $('toast');
  element.textContent = message;
  element.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    element.hidden = true;
  }, 2200);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast('Ссылка скопирована');
    return;
  } catch {
    /* fallback */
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
    toast('Ссылка скопирована');
  } catch {
    toast('Не удалось скопировать');
  } finally {
    area.remove();
  }
}
