import { colors } from '../palette';
import type { CommandKind, Shipment, ShipmentStatusKey } from '../types';

/** ShipmentStatus.kt */
export const STATUS_META: Record<ShipmentStatusKey, { name: string; color: string }> = {
  DOCUMENTS_PREPARATION: { name: 'Новая', color: colors.blue40 },
  SEAL_ACTIVATED: { name: 'ЭПУ активировано', color: colors.blue40 },
  IN_WAY: { name: 'В пути', color: colors.green },
  ARCHIVED: { name: 'Архив', color: colors.grey35 },
  CANCELLED: { name: 'Отменена', color: colors.grey35 },
};

/**
 * Мок текущей перевозки (данные из Preview в ShipmentDetailScreen.kt).
 * Когда появится авторизация Mini App — заменить на запрос GetCurrentShipment.
 */
export const shipment: Shipment = {
  id: 1269729,
  status: 'ARCHIVED',
  driverName: 'Кулик Артём Викторович',
  route: [
    { code: '11216407', name: 'БЕНЯКОНИ-1', letter: 'A' },
    { code: '0002935', name: 'ЗО Бенякони', letter: 'B' },
  ],
  transport: [
    {
      registrationNumber: '1269729',
      vehicleName: 'MAN',
      devices: ['JT_7000313324', 'JT_7000317654', 'JT_70003133200312918931'],
      fastenings: [],
    },
  ],
};

export const shipmentDeviceIds: string[] = shipment.transport.flatMap((unit) => unit.devices);

/** DomainDeviceType по префиксу ID — как getDeviceTypeById в ShipmentDetailViewModel. */
export function deviceType(deviceId: string): string {
  if (deviceId.includes('AG')) return 'AGAT';
  if (deviceId.includes('TF')) return 'TOPFLYTECH';
  if (deviceId.includes('JT709A')) return 'JOINTECH_709A';
  if (deviceId.includes('JT')) return 'JOINTECH';
  if (deviceId.includes('PN01')) return 'PN_01';
  return 'UNSUPPORTED';
}

/** CommandsUtil.prepareCommandSet. */
export function availableCommands(
  deviceId: string,
  status: ShipmentStatusKey | null
): CommandKind[] {
  const type = deviceType(deviceId);

  // ЭПУ, которого нет в перевозке (отсканировано по QR): не ограничиваем.
  if (!status) return ['OPEN', 'WAKE_UP'];

  if (type === 'JOINTECH_709A' || type === 'PN_01') {
    return status === 'ARCHIVED' ? ['OPEN', 'WAKE_UP'] : ['WAKE_UP'];
  }

  return status === 'ARCHIVED' ? ['OPEN'] : [];
}

export const COMMAND_NAMES: Record<CommandKind, string> = {
  OPEN: 'Открыть замок',
  WAKE_UP: 'Разбудить ЭПУ',
};
