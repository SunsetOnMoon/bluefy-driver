/**
 * BLE-протоколы Stigma Driver.
 *
 * Портировано из Android-приложения:
 *   - Jointech709.kt  — 709A (сервис fff0) и AGAT (сервис fff1), ASCII-команды;
 *   - Jointech701.kt  — 701, ASCII-команда (P43,...) через KG-модуль;
 *   - Topflytech.kt / TftCommands.kt / TftUtil.kt — бинарный TFT-протокол.
 *
 * Команда для 709A строится по MAC (как device.mac в Android), для AGAT — по
 * серийному номеру (id после «AG_»). Префиксы JT/JT709A/AG в команду не попадают.
 */

export const DEVICE_TYPES = Object.freeze({
  JOINTECH_709A: 'JOINTECH_709A',
  JOINTECH: 'JOINTECH',
  AGAT: 'AGAT',
  TOPFLYTECH: 'TOPFLYTECH',
  PN_01: 'PN_01',
});

const JOINTECH_SERVICE = '0000fff0-0000-1000-8000-00805f9b34fb';
const AGAT_SERVICE = '0000fff1-0000-1000-8000-00805f9b34fb';
const JOINTECH_WRITE = '0000fff2-0000-1000-8000-00805f9b34fb';
const JOINTECH_NOTIFY = '0000fff3-0000-1000-8000-00805f9b34fb';

const TFT_SERVICE = '27760001-999c-4d6a-9fc4-c7272be10900';
const TFT_WRITE = '27760003-999c-4d6a-9fc4-c7272be10900';
const TFT_NOTIFY = TFT_WRITE;
const TFT_UNLOCK_CONTROL_CODE = 2010;

const TYPE_LABELS = {
  JOINTECH_709A: 'Jointech 709A',
  JOINTECH: 'Jointech 701',
  AGAT: 'АГАТ',
  TOPFLYTECH: 'Topflytech',
  PN_01: 'PN-01',
};

export function typeLabel(type) {
  return TYPE_LABELS[type] || 'ЭПУ';
}

/** null — тип не поддерживается по BLE (PN_01 работает по NFC). */
export function protocolFor(type) {
  switch (type) {
    case DEVICE_TYPES.JOINTECH_709A:
      return {
        kind: 'ascii',
        serviceUuid: JOINTECH_SERVICE,
        writeUuid: JOINTECH_WRITE,
        notifyUuid: JOINTECH_NOTIFY,
      };
    case DEVICE_TYPES.AGAT:
      return {
        kind: 'ascii',
        serviceUuid: AGAT_SERVICE,
        writeUuid: JOINTECH_WRITE,
        notifyUuid: JOINTECH_NOTIFY,
      };
    case DEVICE_TYPES.JOINTECH:
      return {
        kind: 'ascii',
        serviceUuid: JOINTECH_SERVICE,
        writeUuid: JOINTECH_WRITE,
        notifyUuid: JOINTECH_NOTIFY,
      };
    case DEVICE_TYPES.TOPFLYTECH:
      return {
        kind: 'tft',
        serviceUuid: TFT_SERVICE,
        writeUuid: TFT_WRITE,
        notifyUuid: TFT_NOTIFY,
      };
    default:
      return null;
  }
}

/**
 * Фильтры системного окна.
 * У Jointech 709A/AGAT в имени рекламы — MAC, поэтому фильтруем по MAC.
 * Для 701 в имени — серийник/IMEI без префикса.
 * Topflytech кладёт IMEI в service data — фильтра по нему в Web Bluetooth нет,
 * остаётся только сервис (или общий список).
 */
/**
 * Имя, которое устройство показывает в системном окне Bluefy.
 * Соответствует реальным прошивкам:
 *   AG_000002402599   → ESD01_2402599
 *   JT709A_794308003577 → 794308003577
 *   JT_8252651705     → 8252651705
 *   TF_869487064557571 → SolarGuar_7571
 */
export function expectedDeviceName(payload) {
  const id = String(payload.commandId || '').trim();

  if (payload.type === DEVICE_TYPES.AGAT) {
    const digits = id.replace(/\D/g, '');
    if (!digits) return '';
    return `ESD01_${digits.replace(/^0+/, '') || '0'}`;
  }

  if (payload.type === DEVICE_TYPES.TOPFLYTECH) {
    const imei = id.replace(/\D/g, '');
    return imei ? `SolarGuar_${imei.slice(-4)}` : '';
  }

  return id;
}

/** Фильтры системного окна под фактические имена рекламы. */
export function buildFilters(payload, protocol) {
  const values = new Set();
  const id = String(payload.commandId || '').trim();

  switch (payload.type) {
    case DEVICE_TYPES.JOINTECH_709A:
      addValue(values, id);
      addValue(values, `JT709A_${id}`);
      addValue(values, `JT_${id}`);
      break;

    case DEVICE_TYPES.JOINTECH:
      addValue(values, id);
      addValue(values, `JT_${id}`);
      break;

    case DEVICE_TYPES.AGAT:
      addAgatVariants(values, id);
      break;

    case DEVICE_TYPES.TOPFLYTECH:
      addTopflytechVariants(values, id);
      break;

    default:
      addValue(values, id);
  }

  const filters = [];
  for (const value of values) {
    filters.push({ name: value });
    filters.push({ namePrefix: value });
  }

  // Для Jointech сервисный фильтр НЕ добавляем: он матчит все замки с fff0,
  // даже если Bluefy игнорирует фильтр по имени. Для Topflytech сервис
  // уникальный и остаётся дополнительным способом сузить список.
  if (payload.type === DEVICE_TYPES.TOPFLYTECH) {
    filters.push({ services: [protocol.serviceUuid] });
  }

  const seen = new Set();
  return filters.filter((filter) => {
    const key = JSON.stringify(filter);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Проверяет, что выбранное в системном окне устройство — то самое.
 * Если имя не отдаётся или в нём нет цифр (нечего сверять) — доверяем выбору.
 */
export function matchesExpectedName(payload, deviceName) {
  if (!deviceName) return true;

  const selected = String(deviceName).toUpperCase();
  const expected = expectedDeviceName(payload).toUpperCase();

  if (expected && selected.includes(expected)) return true;

  const hasDigits = /\d/.test(selected);

  if (payload.type === DEVICE_TYPES.AGAT) {
    const serial = String(payload.commandId || '')
      .replace(/\D/g, '')
      .replace(/^0+/, '')
      .toUpperCase();
    if (serial && selected.includes(serial)) return true;
    return !hasDigits;
  }

  if (payload.type === DEVICE_TYPES.TOPFLYTECH) {
    const imei = String(payload.commandId || '').replace(/\D/g, '');
    const last4 = imei.slice(-4).toUpperCase();
    if (last4 && selected.includes(last4)) return true;

    // «Модельные» имена без суффикса (SolarGuardX 120 B01) не блокируем.
    if (/SOLARGUARD?X?\s/.test(selected) && !/\d{4}$/.test(selected)) return true;
    return !hasDigits;
  }

  // JOINTECH_709A / JOINTECH: имя обычно и есть ID без префикса.
  return !hasDigits;
}

function addAgatVariants(set, commandId) {
  const digits = String(commandId || '').replace(/\D/g, '');
  if (!digits) return;

  const padded = digits.padStart(12, '0');
  const unpadded = digits.replace(/^0+/, '') || '0';

  for (const prefix of ['ESD01', 'ESD']) {
    addValue(set, `${prefix}_${unpadded}`);
    addValue(set, `${prefix}${unpadded}`);
    addValue(set, `${prefix}_${padded}`);
    addValue(set, `${prefix}${padded}`);
  }

  addValue(set, unpadded);
  addValue(set, padded);
}

function addTopflytechVariants(set, commandId) {
  const imei = String(commandId || '').replace(/\D/g, '');
  if (!imei) return;

  const last4 = imei.slice(-4);

  for (const prefix of ['SolarGuar', 'SolarGuard', 'SolarGuardX']) {
    addValue(set, `${prefix}_${last4}`);
    addValue(set, `${prefix}${last4}`);
    addValue(set, prefix);
  }

  addValue(set, last4);
}

function addValue(set, raw) {
  const value = String(raw || '').trim();
  if (!value) return;

  set.add(value);
  set.add(value.toUpperCase());
  set.add(value.toLowerCase());
}


/** Кадры команды для выбранного протокола. */
export function buildFrames(payload) {
  const { type, commandId, mac, password, userId, command } = payload;

  if (type === DEVICE_TYPES.JOINTECH_709A || type === DEVICE_TYPES.AGAT) {
    const id = commandId || mac;
    const text =
      command === 'WAKE_UP'
        ? `(${id},1,001,BASE,1)`
        : `(${id},1,001,ELOCK,5,1,${password})`;
    return [new TextEncoder().encode(text)];
  }

  if (type === DEVICE_TYPES.JOINTECH) {
    // Jointech701: (P43,PASSWORD,BY_USER) — открытие замка.
    return [new TextEncoder().encode(`(P43,${password},BY_${userId})`)];
  }

  if (type === DEVICE_TYPES.TOPFLYTECH) {
    return [buildTftOpen(password)];
  }

  throw new Error(`Протокол ${type} не поддерживается`);
}

/**
 * Topflytech: getCmdContent(unlockHead, password, isNeedUniqueID=true).
 * [0x60, 0x07, 0xDA, len(password)+6, password..., uniqueId(6)]
 */
function buildTftOpen(password) {
  const pwd = new TextEncoder().encode(String(password));
  const unique = getUniqueId();
  const frame = new Uint8Array(4 + pwd.length + unique.length);

  frame[0] = 0x60;
  frame[1] = 0x07;
  frame[2] = 0xda;
  frame[3] = pwd.length + unique.length;

  frame.set(pwd, 4);
  frame.set(unique, 4 + pwd.length);

  return frame;
}

/** Стабильный 6-байтовый идентификатор (аналог UniqueIDTool). */
function getUniqueId() {
  const KEY = 'stigma.ble.uniqueId';

  let hex = '';
  try {
    hex = localStorage.getItem(KEY) || '';
  } catch {
    /* приватный режим */
  }

  if (!/^[0-9a-f]{12}$/i.test(hex)) {
    const bytes = crypto.getRandomValues(new Uint8Array(6));
    hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    try {
      localStorage.setItem(KEY, hex);
    } catch {
      /* ignore */
    }
  }

  const result = new Uint8Array(6);
  for (let i = 0; i < 6; i += 1) {
    result[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return result;
}

/**
 * Парсер ответов. push() принимает байты нотификации и возвращает массив
 * результатов { status: 'ok' | 'rejected' | 'unknown', ... }.
 */
export function createAckParser(type) {
  if (type === DEVICE_TYPES.TOPFLYTECH) return createTftParser();
  return createAsciiParser(type);
}

function createAsciiParser(type) {
  let buffer = '';

  const takeFrame = () => {
    const start = buffer.indexOf('(');
    if (start < 0) {
      buffer = '';
      return null;
    }
    const end = buffer.indexOf(')', start);
    if (end < 0) {
      if (start > 0) buffer = buffer.slice(start);
      return null;
    }
    const frame = buffer.slice(start, end + 1);
    buffer = buffer.slice(end + 1);
    return frame;
  };

  return {
    push(bytes) {
      buffer += new TextDecoder().decode(bytes);
      const results = [];
      let frame = takeFrame();
      while (frame !== null) {
        results.push(evaluateAsciiFrame(type, frame));
        frame = takeFrame();
      }
      return results;
    },
  };
}

function evaluateAsciiFrame(type, frame) {
  const trimmed = frame.trim();

  if (type === DEVICE_TYPES.JOINTECH_709A || type === DEVICE_TYPES.AGAT) {
    if (/ELOCK\s*,\s*5/i.test(trimmed)) {
      return {
        status: trimmed.endsWith('0)') ? 'ok' : 'rejected',
        frame: trimmed,
      };
    }
    if (/BASE\s*,\s*1/i.test(trimmed)) {
      return { status: 'ok', frame: trimmed };
    }
  }

  if (type === DEVICE_TYPES.JOINTECH && /\bP43\b/i.test(trimmed)) {
    const fields = trimmed.replace(/^\(|\)$/g, '').split(',');
    return {
      status: Number(fields[2]) === 1 ? 'ok' : 'rejected',
      frame: trimmed,
    };
  }

  return { status: 'unknown', frame: trimmed };
}

function createTftParser() {
  let buffer = new Uint8Array(0);

  return {
    push(bytes) {
      const merged = new Uint8Array(buffer.length + bytes.length);
      merged.set(buffer, 0);
      merged.set(bytes, buffer.length);
      buffer = merged;

      const results = [];
      let index = 0;

      while (index + 4 <= buffer.length) {
        const head = buffer[index + 3];
        const isError = (head & 0x80) !== 0;
        const length = head & 0x7f;
        const total = isError ? 4 : 4 + length;

        if (index + total > buffer.length) break;

        const controlCode = (buffer[index + 1] << 8) | buffer[index + 2];

        if (isError) {
          results.push({
            status: 'rejected',
            controlCode,
            errorCode: head & 0x7f,
          });
        } else if (controlCode === TFT_UNLOCK_CONTROL_CODE) {
          results.push({ status: 'ok', controlCode });
        } else {
          results.push({ status: 'unknown', controlCode });
        }

        index += total;
      }

      buffer = buffer.slice(index);
      return results;
    },
  };
}
