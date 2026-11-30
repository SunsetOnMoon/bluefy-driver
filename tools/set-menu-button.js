'use strict';

/**
 * Ставит Mini App кнопкой меню бота (кнопка слева от поля ввода).
 *
 *   PowerShell:
 *     $env:TELEGRAM_BOT_TOKEN="123456:ABC..."
 *     $env:MINI_APP_URL="https://your-domain.example/webapp/"
 *     npm run menu
 *
 * Альтернатива без скрипта: BotFather → /newapp (даёт t.me/<bot>/<app>).
 */

const token = process.env.TELEGRAM_BOT_TOKEN;
const appUrl = process.env.MINI_APP_URL;

async function main() {
  if (!token || !appUrl) {
    console.error('Нужны переменные окружения TELEGRAM_BOT_TOKEN и MINI_APP_URL.');
    process.exit(1);
  }

  if (!/^https:\/\//i.test(appUrl)) {
    console.error('MINI_APP_URL должен начинаться с https:// — Telegram не открывает http.');
    process.exit(1);
  }

  const response = await fetch(
    `https://api.telegram.org/bot${token}/setChatMenuButton`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        menu_button: {
          type: 'web_app',
          text: 'Bluefy',
          web_app: { url: appUrl },
        },
      }),
    }
  );

  const body = await response.text();
  console.log(response.status, body);

  if (!response.ok) process.exit(1);
  console.log(`Готово: кнопка меню ведёт на ${appUrl}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
