import type { ApiDevice, ApiShipment } from '../api';
import { colors } from '../palette';
import type {
  CommandKind,
  DeviceType,
  RoutePoint,
  Shipment,
  ShipmentStatusKey,
} from '../types';

export const STATUS_META: Record<ShipmentStatusKey, { name: string; color: string }> = {
  DOCUMENTS_PREPARATION: { name: 'Новая', color: colors.blue40 },
  SEAL_ACTIVATED: { name: 'ЭПУ активировано', color: colors.blue40 },
  IN_WAY: { name: 'В пути', color: colors.green },
  ARCHIVED: { name: 'Архив', color: colors.grey35 },
  CANCELLED: { name: 'Отменена', color: colors.grey35 },
};

export const COMMAND_NAMES: Record<CommandKind, string> = {
  OPEN: 'Открыть замок',
  WAKE_UP: 'Разбудить ЭПУ',
};

/** Аналог ShipmentMapper.kt: только то, что показывает экран. */
export function mapShipment(dto: ApiShipment): Shipment {
  const status = (dto.status in STATUS_META ? dto.status : 'CANCELLED') as ShipmentStatusKey;
  const driverName =
    [dto.driverLastName, dto.driverFirstName, dto.driverMiddleName]
      .filter((part) => Boolean(part && part.trim()))
      .join(' ')
      .trim() || '—';

  const route: RoutePoint[] = [];

  if (dto.startStorage) {
    route.push({
      code: dto.startStorage.code || '',
      name: dto.startStorage.name || '',
      letter: 'A',
    });
  }
  if (dto.destinationStorage) {
    route.push({
      code: dto.destinationStorage.code || '',
      name: dto.destinationStorage.name || '',
      letter: 'B',
    });
  }

  return {
    id: dto.id,
    status,
    driverName,
    route,
    transport: (dto.transportList || []).map((transport) => ({
      registrationNumber: transport.registrationNumber || '',
      vehicleName: transport.vehicleName || '',
      devices: (transport.devices || []).map((device) => ({
        id: device.id,
        type: device.type,
        imei: device.imei ?? null,
      })),
      fastenings: (transport.fastenings || []).map((fastening) => fastening.id),
    })),
  };
}

/** CommandsUtil.prepareCommandSet. PN_01 работает через NFC — в вебе недоступен. */
export function availableCommands(
  type: DeviceType,
  status: ShipmentStatusKey
): CommandKind[] {
  if (type === 'PN_01') return [];

  if (type === 'JOINTECH_709A') {
    return status === 'ARCHIVED' ? ['OPEN', 'WAKE_UP'] : ['WAKE_UP'];
  }

  return status === 'ARCHIVED' ? ['OPEN'] : [];
}

/**
 * Убирает служебные префиксы из ID: JT_, JT709A_, AG_, TF_, PN01_.
 * В команду уходит «чистый» идентификатор (MAC, серийник или IMEI).
 */
export function stripDevicePrefix(id: string): string {
  return String(id || '')
    .trim()
    .replace(/^(?:JT709A|JT|AG|TF|PN01)(?:_|(?=\d))/i, '')
    .trim();
}

/**
 * Идентификатор, который уходит в BLE-команду.
 *   AGAT          — серийник (id после «AG_»);
 *   JOINTECH_709A — MAC с сервера (как ConfigParam.MAC в Android);
 *   JOINTECH/TFT  — чистый IMEI/серийник для поиска устройства.
 */
export function commandIdFor(type: DeviceType, device: ApiDevice): string {
  if (type === 'AGAT') {
    const serial = String(device.id || '').split('_').pop() || device.id || '';
    return stripDevicePrefix(serial);
  }

  // 709A анонсируется именем, равным ID без префикса (JT709A_794308003577 →
  // 794308003577), поэтому mac с сервера здесь не нужен.
  return stripDevicePrefix(device.id);
}
