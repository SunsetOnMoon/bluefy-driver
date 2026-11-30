/** Тонкая обёртка над Telegram.WebApp (без SDK-зависимостей). */

type TelegramWebApp = {
  initData?: string;
  initDataUnsafe?: { user?: { id?: number } };
  platform?: string;
  ready?: () => void;
  expand?: () => void;
  close?: () => void;
  isVersionAtLeast?: (version: string) => boolean;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  openLink?: (url: string, options?: { try_instant_view?: boolean }) => void;
  HapticFeedback?: {
    notificationOccurred?: (type: 'success' | 'error' | 'warning') => void;
  };
};

type TelegramNamespace = { WebApp?: TelegramWebApp };

export const tg: TelegramWebApp | null =
  (window as unknown as { Telegram?: TelegramNamespace }).Telegram?.WebApp ?? null;

export const inTelegram = Boolean(tg && tg.platform && tg.platform !== 'unknown');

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

/** Значение заголовка DeviceName для /driver-app/login. */
export function telegramDeviceName(): string {
  if (!inTelegram || !tg) {
    const platform = navigator.platform || 'Web';
    return `Telegram ${platform}`.trim();
  }

  const userId = tg.initDataUnsafe?.user?.id;
  return `Telegram ${tg.platform || 'web'}${userId ? ` ${userId}` : ''}`;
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

export function haptic(type: 'success' | 'error' | 'warning'): void {
  try {
    tg?.HapticFeedback?.notificationOccurred?.(type);
  } catch {
    /* ignore */
  }
}
