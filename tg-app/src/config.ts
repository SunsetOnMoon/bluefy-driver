const params = new URLSearchParams(window.location.search);

/**
 * Базовый URL бэкенда. Можно переопределить через ?api=… в ссылке Mini App
 * или VITE_API_BASE_URL при сборке.
 */
export const API_BASE_URL = (
  params.get('api') ||
  import.meta.env.VITE_API_BASE_URL ||
  'https://api.stigma.by'
).replace(/\/+$/, '');

export const TOKEN_KEY = 'stigma.driver.token';

/**
 * Токен водителя для Authorization. В проде его должен выдавать бот/бэкенд
 * (initData → сессия), сейчас можно передать ?token=… или сохранить заранее.
 */
export function getToken(): string {
  try {
    return params.get('token') || localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function saveToken(token: string): void {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    /* приватный режим */
  }
}

export function clearToken(): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
}
