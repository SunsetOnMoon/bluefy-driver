/** Хранение сессии водителя (Mini App не имеет доступа к Android SharedPreferences). */

export const API_URLS = [
  'https://api-dev2.stigma.by',
  'https://api-preprod.stigma.by',
  'https://api.stigma.by',
] as const;

export const DEFAULT_API_URL = API_URLS[2];

export interface Session {
  token: string;
  userId: string;
  apiBase: string;
}

const TOKEN_KEY = 'stigma.driver.token';
const USER_KEY = 'stigma.driver.userId';
const API_KEY = 'stigma.driver.apiBase';

export function loadSession(): Session | null {
  try {
    const token = localStorage.getItem(TOKEN_KEY) || '';
    const userId = localStorage.getItem(USER_KEY) || '';
    const apiBase = localStorage.getItem(API_KEY) || DEFAULT_API_URL;

    if (!token) return null;
    return { token, userId, apiBase };
  } catch {
    return null;
  }
}

export function saveSession(session: Session): void {
  try {
    localStorage.setItem(TOKEN_KEY, session.token);
    localStorage.setItem(USER_KEY, session.userId);
    localStorage.setItem(API_KEY, session.apiBase);
  } catch {
    /* приватный режим */
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(API_KEY);
  } catch {
    /* ignore */
  }
}
