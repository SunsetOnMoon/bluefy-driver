/** Тонкая обёртка над Telegram.WebApp (без SDK-зависимостей). */

type TelegramWebApp = {
  initData?: string;
  platform?: string;
  ready?: () => void;
  expand?: () => void;
  close?: () => void;
  isVersionAtLeast?: (version: string) => boolean;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  openLink?: (url: string, options?: { try_instant_view?: boolean }) => void;
  showScanQrPopup?: (
    params: { text?: string },
    callback?: (text: string) => boolean
  ) => void;
  onEvent?: (event: string, handler: (payload: unknown) => void) => void;
  HapticFeedback?: {
    notificationOccurred?: (type: 'success' | 'error' | 'warning') => void;
    selectionChanged?: () => void;
  };
};

type TelegramNamespace = { WebApp?: TelegramWebApp };

export const tg: TelegramWebApp | null =
  (window as unknown as { Telegram?: TelegramNamespace }).Telegram?.WebApp ?? null;

export const inTelegram = Boolean(tg && tg.platform && tg.platform !== 'unknown');

let qrResolve: ((value: string | null) => void) | null = null;

function settleQr(value: string | null): void {
  if (!qrResolve) return;
  const resolve = qrResolve;
  qrResolve = null;
  resolve(value);
}

if (inTelegram && tg) {
  try {
    tg.onEvent?.('qrTextReceived', (payload) => {
      const data =
        payload && typeof payload === 'object' && 'data' in payload
          ? (payload as { data?: unknown }).data
          : payload;
      settleQr(typeof data === 'string' ? data : null);
    });
    tg.onEvent?.('scanQrPopupClosed', () => settleQr(null));
  } catch {
    /* старый клиент */
  }
}

export function initTelegram(): void {
  if (!inTelegram || !tg) return;
  try {
    tg.ready?.();
    tg.expand?.();
  } catch {
    /* ignore */
  }
  try {
    if (!tg.isVersionAtLeast || tg.isVersionAtLeast('6.9')) {
      tg.setHeaderColor?.('#FFFFFF');
      tg.setBackgroundColor?.('#FFFFFF');
    }
  } catch {
    /* ignore */
  }
}

export function openExternal(url: string): void {
  if (inTelegram && tg && typeof tg.openLink === 'function') {
    try {
      tg.openLink(url, { try_instant_view: false });
      return;
    } catch {
      /* падаем в обычную навигацию */
    }
  }
  window.location.href = url;
}

/**
 * Нативный сканер Telegram. null — сканер недоступен, нужен фолбэк на камеру.
 */
export function scanQrNative(): Promise<string | null> | null {
  const supported =
    inTelegram &&
    tg &&
    typeof tg.showScanQrPopup === 'function' &&
    (!tg.isVersionAtLeast || tg.isVersionAtLeast('6.4'));

  if (!supported) return null;

  return new Promise<string | null>((resolve) => {
    qrResolve = resolve;
    try {
      tg!.showScanQrPopup?.({ text: 'Наведите камеру на QR-код ЭПУ' }, (text) => {
        if (!text) return false; // продолжаем сканировать
        settleQr(text);
        return true; // закрыть попап
      });
    } catch {
      settleQr(null);
    }
  });
}

export function haptic(type: 'success' | 'error' | 'warning'): void {
  try {
    tg?.HapticFeedback?.notificationOccurred?.(type);
  } catch {
    /* ignore */
  }
}
