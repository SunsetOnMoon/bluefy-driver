/**
 * Отправка лога «на сервер».
 *
 * ЗАГЛУШКА: сервер замокан печатью.
 *   1) событие всегда печатается в консоль клиента;
 *   2) параллельно уходит POST /api/log, где server.js печатает его в консоль
 *      процесса (если страница открыта с этого dev-сервера).
 *
 * Чтобы подключить настоящий бэкенд, замените fetch ниже своим вызовом —
 * структура события (event/status/id/command/…) останется прежней.
 *
 * Пароль в лог НЕ попадает: команда передаётся в маскированном виде.
 */

const ENDPOINT = '/api/log';
const TIMEOUT_MS = 3000;

export async function logToServer(event) {
  const entry = { ts: new Date().toISOString(), ...event };

  // ── мок сервера: печать на клиенте ──────────────────────────────
  console.info('[log → server]', entry);

  // ── мок сервера: печать на сервере (server.js → POST /api/log) ──
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
      signal: controller.signal,
      keepalive: true,
    });
  } catch {
    /* страница открыта без dev-сервера — лог уже напечатан на клиенте */
  } finally {
    clearTimeout(timer);
  }
}
