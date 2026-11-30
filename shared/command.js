/**
 * Общая логика: BLE-параметры, сборка команды, разбор QR,
 * компактное кодирование для передачи через URL.
 *
 * Модуль используется и Mini App (/webapp/), и BLE-страницей (/ble/).
 */

/* ── BLE-профиль устройства ──────────────────────────────────────────
 * Соответствует Kotlin-профилю Jointech709:
 *   service = 0000fff0-…, write = 0000fff2-…, notify = 0000fff3-…
 */
export const DEVICE_SERVICE_UUID = '0000fff0-0000-1000-8000-00805f9b34fb';
export const DEVICE_WRITE_UUID = '0000fff2-0000-1000-8000-00805f9b34fb';
export const DEVICE_NOTIFY_UUID = '0000fff3-0000-1000-8000-00805f9b34fb';

/* ── Формат команды ──────────────────────────────────────────────────
 * (ID,1,001,ELOCK,5,1,PASSWORD)
 * Фиксированные поля вынесены сюда, чтобы их было легко поправить.
 */
export const COMMAND_FIELDS = Object.freeze({
  gateway: '1',
  channel: '001',
  action: 'ELOCK',
  mode: '5',
  sequence: '1',
});

/* ID устройства: латиница, цифры, точка, дефис, подчёркивание. */
const ID_RE = /^[A-Za-z0-9._-]{1,32}$/;

/* Пароль: печатный ASCII без пробелов, но без , ( ) — они разделяют команду. */
const PASSWORD_RESERVED = new Set([',', '(', ')']);

/** Собирает строку команды из ID и пароля. */
export function buildCommand({ id, password }) {
  const { gateway, channel, action, mode, sequence } = COMMAND_FIELDS;
  return `(${String(id).trim()},${gateway},${channel},${action},${mode},${sequence},${password})`;
}

export function isValidId(id) {
  return ID_RE.test(String(id ?? '').trim());
}

export function isValidPassword(password) {
  const value = String(password ?? '');
  if (value.length < 1 || value.length > 64) return false;

  for (const char of value) {
    const code = char.codePointAt(0);
    if (code < 0x21 || code > 0x7e) return false; // печатный ASCII, без пробела
    if (PASSWORD_RESERVED.has(char)) return false; // ломают формат команды
  }
  return true;
}

/** Скрывает пароль для логов и предпросмотра: (ID,1,001,ELOCK,5,1,***) */
export function maskCommand(command) {
  const text = String(command ?? '');
  const lastComma = text.lastIndexOf(',');
  if (lastComma === -1) return text;
  return `${text.slice(0, lastComma)},***)`;
}

/* ── Разбор содержимого QR ─────────────────────────────────────────── */

const ID_KEYS = ['id', 'deviceId', 'device_id', 'devId', 'sn', 'imei', 'device'];

/**
 * Достаёт ID из произвольного текста QR:
 *   - JSON           → {"id":"865…"}
 *   - команда        → (865…,1,001,ELOCK,5,1,pass)
 *   - URL            → https://…/device/865…?sn=865…
 *   - key=value      → id=865…;sn=…
 *   - просто токен   → 865454000000001
 * Возвращает строку или null, если ничего похожего нет.
 */
export function extractDeviceId(input) {
  if (input == null) return null;
  const raw = String(input).trim();
  if (!raw) return null;

  const fromJson = tryJson(raw);
  if (fromJson) return fromJson;

  const fromCommand = raw.match(/^\(\s*([^,()]+)\s*,/);
  if (fromCommand) return cleanId(fromCommand[1]);

  const fromUrl = tryUrl(raw);
  if (fromUrl !== undefined) return fromUrl; // null = URL без ID

  const fromPair = raw.match(/(?:^|[?&;,\s])(?:id|deviceId|device_id|sn|imei)=([^&;,\s]+)/i);
  if (fromPair) return cleanId(fromPair[1]);

  const direct = cleanId(raw);
  if (direct) return direct;

  // Последний «похожий на ID» токен — например "JT709:865454000000001".
  const tokens = raw.match(/[A-Za-z0-9][A-Za-z0-9._-]{3,31}/g);
  if (tokens && tokens.length) return cleanId(tokens[tokens.length - 1]);

  return null;
}

function tryJson(raw) {
  if (!raw.startsWith('{')) return null;
  try {
    const obj = JSON.parse(raw);
    if (!obj || typeof obj !== 'object') return null;
    for (const key of ID_KEYS) {
      const value = obj[key];
      if (value != null && String(value).trim()) {
        const id = cleanId(String(value));
        if (id) return id;
      }
    }
  } catch {
    /* не JSON — идём дальше */
  }
  return null;
}

/** undefined — «это не URL», null — «URL, но ID не найден». */
function tryUrl(raw) {
  const looksLikeUrl =
    /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) || raw.includes('?') || raw.startsWith('/');
  if (!looksLikeUrl) return undefined;

  try {
    const url = new URL(raw, 'https://placeholder.invalid');

    for (const key of ID_KEYS) {
      const value = url.searchParams.get(key);
      if (value && value.trim()) {
        const id = cleanId(value);
        if (id) return id;
      }
    }

    const segment = url.pathname.split('/').filter(Boolean).pop();
    if (segment) {
      const id = cleanId(decodeURIComponent(segment));
      if (id) return id;
    }
    return null;
  } catch {
    return undefined;
  }
}

function cleanId(value) {
  const cleaned = String(value)
    .trim()
    .replace(/^["'<([\]]+/, '')
    .replace(/["'>)\]]+$/, '');
  return ID_RE.test(cleaned) ? cleaned : null;
}

/* ── base64url для передачи команды в URL ──────────────────────────── */

export function b64urlEncode(text) {
  const bytes = new TextEncoder().encode(String(text));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function b64urlDecode(text) {
  const value = String(text).replace(/-/g, '+').replace(/_/g, '/');
  const padded = value + '='.repeat((4 - (value.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}
