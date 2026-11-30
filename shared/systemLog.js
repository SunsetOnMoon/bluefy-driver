/**
 * Системный лог Stigma Driver.
 *
 * Контракт повторяет нативное Android-приложение
 * (SystemLogRepositoryImpl → SystemLogService → POST /driver-app/system-logs/create):
 *
 *   DTO   — SystemLogWriteDto (все поля, null сериализуются);
 *   тип   — LogType (UNLOCK_DEVICE_WITH_* / WAKE_UP_DEVICE_WITH_SHIPMENT);
 *   время — UTC, 'yyyy-MM-dd'T'HH:mm:ss.SSSSSSSSS'Z'';
 *   headers — Mobile-Application-Name: STIGMA_DRIVER, Authorization: <token>.
 *
 * Мок: событие всегда печатается в консоль. Реальный запрос уходит, только
 * если переданы apiBase и token — иначе остаётся print (как в исходном ТЗ).
 */

export const SYSTEM_LOG_ENDPOINT = '/driver-app/system-logs/create';

export const SYSTEM_LOG_TYPES = Object.freeze({
  UNLOCK_WITH_SHIPMENT: 'UNLOCK_DEVICE_WITH_SHIPMENT_BLUETOOTH',
  UNLOCK_WITHOUT_SHIPMENT: 'UNLOCK_DEVICE_WITH_NO_SHIPMENT_BLUETOOTH',
  WAKE_UP_WITH_SHIPMENT: 'WAKE_UP_DEVICE_WITH_SHIPMENT',
});

/**
 * Соответствует DeviceMapper.mapDeviceCommandToLogType + DomainLogType.UNKNOWN.
 * null — событие не логируется.
 */
export function resolveLogType(commandKind, shipmentId) {
  if (commandKind === 'OPEN') {
    return shipmentId != null
      ? SYSTEM_LOG_TYPES.UNLOCK_WITH_SHIPMENT
      : SYSTEM_LOG_TYPES.UNLOCK_WITHOUT_SHIPMENT;
  }
  if (commandKind === 'WAKE_UP' && shipmentId != null) {
    return SYSTEM_LOG_TYPES.WAKE_UP_WITH_SHIPMENT;
  }
  return null;
}

/** SystemLogWriteDto. */
export function buildSystemLog({ type, deviceId, shipmentId = null, now = new Date() }) {
  return {
    activeShipmentId: shipmentId ?? null,
    type,
    dateTime: formatDateTime(now),
    deviceId,
    intervalCurrent: null,
    intervalOld: null,
    intervalReportSecondsOld: null,
    intervalReportSecondsCurrent: null,
    vibrationCoefficientOld: null,
    vibrationCoefficientCurrent: null,
    alarmVibrationCoefficientOld: null,
    alarmVibrationCoefficientCurrent: null,
  };
}

export async function sendSystemLog({ type, deviceId, shipmentId = null, apiBase, token }) {
  if (!type) {
    // Как в SystemLogRepositoryImpl: UNKNOWN не отправляем.
    return { sent: false, skipped: true, reason: 'тип события не определён' };
  }

  const payload = buildSystemLog({ type, deviceId, shipmentId });

  // ── мок: печать ───────────────────────────────────────────────
  console.info('[system log → server]', payload);

  if (!apiBase || !token) {
    return { sent: false, skipped: true, reason: 'нет apiBase/token' };
  }

  try {
    const response = await fetch(`${String(apiBase).replace(/\/+$/, '')}${SYSTEM_LOG_ENDPOINT}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Mobile-Application-Name': 'STIGMA_DRIVER',
        Authorization: token,
      },
      body: JSON.stringify(payload),
      keepalive: true,
    });

    console.info('[system log → server] HTTP', response.status);
    return { sent: true, status: response.status, ok: response.ok };
  } catch (error) {
    console.warn('[system log → server] failed', error);
    return { sent: false, error: String(error) };
  }
}

/** 'yyyy-MM-ddTHH:mm:ss.SSSSSSSSSZ' в UTC, как DateTimeFormat.FULL_DATE_TIME. */
function formatDateTime(date) {
  return date.toISOString().replace(/Z$/, '000000Z');
}
