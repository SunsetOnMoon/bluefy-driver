export type SystemLogType =
  | 'UNLOCK_DEVICE_WITH_SHIPMENT_BLUETOOTH'
  | 'UNLOCK_DEVICE_WITH_NO_SHIPMENT_BLUETOOTH'
  | 'WAKE_UP_DEVICE_WITH_SHIPMENT';

export interface SystemLogDto {
  activeShipmentId: number | null;
  type: SystemLogType;
  dateTime: string;
  deviceId: string;
  intervalCurrent: number | null;
  intervalOld: number | null;
  intervalReportSecondsOld: number | null;
  intervalReportSecondsCurrent: number | null;
  vibrationCoefficientOld: number | null;
  vibrationCoefficientCurrent: number | null;
  alarmVibrationCoefficientOld: number | null;
  alarmVibrationCoefficientCurrent: number | null;
}

export interface SendSystemLogResult {
  sent: boolean;
  status?: number;
  ok?: boolean;
  skipped?: boolean;
  reason?: string;
  error?: string;
}

export const SYSTEM_LOG_ENDPOINT: string;
export const SYSTEM_LOG_TYPES: {
  UNLOCK_WITH_SHIPMENT: 'UNLOCK_DEVICE_WITH_SHIPMENT_BLUETOOTH';
  UNLOCK_WITHOUT_SHIPMENT: 'UNLOCK_DEVICE_WITH_NO_SHIPMENT_BLUETOOTH';
  WAKE_UP_WITH_SHIPMENT: 'WAKE_UP_DEVICE_WITH_SHIPMENT';
};

export function resolveLogType(
  commandKind: 'OPEN' | 'WAKE_UP',
  shipmentId: number | null
): SystemLogType | null;

export function buildSystemLog(args: {
  type: SystemLogType;
  deviceId: string;
  shipmentId?: number | null;
  now?: Date;
}): SystemLogDto;

export function sendSystemLog(args: {
  type: SystemLogType | null;
  deviceId: string;
  shipmentId?: number | null;
  apiBase?: string;
  token?: string;
}): Promise<SendSystemLogResult>;
