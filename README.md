# bluefy-driver

Telegram Mini App, который принимает **QR-код устройства** и **пароль**, собирает команду
`(ID,1,001,ELOCK,5,1,PASSWORD)` и передаёт её в браузер **Bluefy**, где через Web Bluetooth
команда пишется в BLE-характеристику замка. При успешной записи отправляется лог «на сервер»
(сейчас **замокан печатью** в консоль).

## Почему так, а не иначе

На iOS Telegram открывает Mini App в WKWebView, где:

- **нет Web Bluetooth** (Apple не даёт его ни Safari, ни WebView);
- **блокируются кастомные схемы** (`bluefy://…`) при прямом вызове из WebView.

Поэтому используется проверенная схема: Mini App открывает обычную **HTTPS-страницу-переходник**,
а уже она делает `location.replace('bluefy://open?url=…')`. Bluefy — единственный iOS-браузер
с Web Bluetooth, он же поддерживает схему `bluefy://open?url=`.

```
Telegram Mini App (/webapp/)
  QR → ID · пароль → (ID,1,001,ELOCK,5,1,PASSWORD)
        │
        ▼  Telegram.WebApp.openLink('/go/?u=…')
HTTPS-переходник (/go/)
        │  bluefy://open?url=…
        ▼
Bluefy · BLE-страница (/ble/)
  requestDevice → fff0 → fff2 (запись чанками 20 Б) · notify fff3
        │
        ▼  успех → лог «на сервер» (мок: print)
```

На Android роли другие: Chrome умеет Web Bluetooth сам, поэтому в переходнике есть кнопка
«Открыть BLE-страницу без Bluefy».

## Структура

| Путь | Что это |
| --- | --- |
| `webapp/` | Telegram Mini App: QR, пароль, предпросмотр, передача в Bluefy |
| `webapp/scanner.html` | Камерный QR-сканер (fallback, если нет нативного сканера Telegram) |
| `ble/` | Web Bluetooth-страница: подключение и запись в `fff2` |
| `go/` | HTTPS-переходник на `bluefy://` |
| `shared/command.js` | UUID, формат команды, разбор QR, base64url |
| `shared/logger.js` | **мок сервера логов** — печать + `POST /api/log` |
| `shared/ui.css` | общие стили (тема Telegram + системная светлая/тёмная) |
| `server.js` | dev-сервер без зависимостей, печатает лог-события |
| `tools/set-menu-button.js` | ставит Mini App кнопкой меню бота |

## Запуск

Нужен Node.js 18+.

```powershell
npm start
# Mini App : http://localhost:8080/webapp/
# BLE page : http://localhost:8080/ble/
# Mock log : POST http://localhost:8080/api/log → print
```

Telegram Mini Apps и Web Bluetooth требуют **HTTPS с доверенным сертификатом**
(исключение — `localhost`). Самоподписанный сертификат и `mkcert` не подойдут: ни
Telegram, ни Bluefy их не примут. Полученный `https://…` — это `BASE_URL`.

### Где взять HTTPS

Приложение полностью статическое (лог замокан печатью в консоль), поэтому самый
устойчивый путь — **статический хостинг**, а не туннель:

| Вариант | Плюсы | Минусы |
| --- | --- | --- |
| **GitHub Pages** | стабильный URL, HTTPS из коробки | нужен публичный репозиторий |
| **Netlify Drop** | перетащить папку, без git и CLI | аккаунт Netlify |
| **Vercel / Surge** | деплой одной командой | аккаунт |
| **localhost.run / tunnelmole** | без регистрации, для быстрого теста | URL живёт, пока открыт туннель, и меняется |

**GitHub Pages:**

```powershell
# в корне проекта, после создания публичного репозитория на GitHub
git init
git add .
git commit -m "bluefy-driver"
git branch -M main
git remote add origin https://github.com/<user>/bluefy-driver.git
git push -u origin main
```

Затем Settings → Pages → Source: `Deploy from a branch` → `main` / `/ (root)` → Save.
Mini App URL: `https://<user>.github.io/bluefy-driver/webapp/` — его и указывайте в
BotFather. Относительные ссылки (`../ble/`, `../go/`) работают в подпапке как есть.

На статическом хостинге `POST /api/log` вернёт 404 — это ожидаемо: логгер уже переживает
ошибку и печатает событие в консоль клиента. Серверная печать (`server.js`) появляется
только при запуске с настоящего сервера.

**Без регистрации (быстрый тест):**

```powershell
npm start
# во втором терминале:
ssh -R 80:localhost:8080 -o StrictHostKeyChecking=accept-new nokey@localhost.run
# → https://xxxx.lhr.life   (URL меняется при каждом перезапуске)

# либо
npx tunnelmole 8080
# → https://xxxx.tunnelmole.net
```

**Microsoft Dev Tunnels** в РФ часто недоступен: `*.devtunnels.ms` подменяется DNS-ом
провайдера, TLS не устанавливается. Если у вас домен открывается:

```powershell
winget install Microsoft.devtunnel
devtunnel user login
devtunnel host -p 8080 --allow-anonymous
```

Флаг `--allow-anonymous` обязателен, иначе вместо приложения будет страница входа Microsoft.
Проверяйте итоговый URL **с телефона в мобильной сети**: Wi-Fi и оператор блокируют
разные домены.

> Web Bluetooth на desktop-Chrome работает и с `http://localhost` — удобно проверять `/ble/`
> без телефона (эмулятора BLE нет, но UI и ошибки видно).

## Подключение к Telegram

1. Создайте бота у [@BotFather](https://t.me/BotFather).
2. `/newapp` → выберите бота → название, описание, иконка → **Web App URL** = `${BASE_URL}/webapp/`.
   BotFather выдаст ссылку вида `https://t.me/<bot>/<app>`.
3. Либо поставьте Mini App кнопкой меню:

```powershell
$env:TELEGRAM_BOT_TOKEN="123456:ABC..."
$env:MINI_APP_URL="https://your-domain.example/webapp/"
npm run menu
```

Токен в README/репозиторий не коммитьте.

## Формат QR и команды

QR может содержать что угодно из этого — ID извлекается автоматически:

- просто токен: `865454000000001`;
- JSON: `{"id":"865454000000001"}`;
- URL: `https://example.com/dev/865454000000001` или `…?id=865454000000001`;
- пары: `id=865454000000001;sn=…`;
- саму команду: `(865454000000001,1,001,ELOCK,5,1,pass)`.

Допустимый ID — латиница, цифры, `.` `_` `-`, до 32 символов. Пароль — печатный ASCII без
пробелов и без `,` `(` `)` (они разделяют поля команды), до 64 символов. Пароль вводится
вручную, нигде не сохраняется и в лог не попадает.

Команда: `(ID,1,001,ELOCK,5,1,PASSWORD)`. Фиксированные поля вынесены в `COMMAND_FIELDS`
в [`shared/command.js`](shared/command.js).

## BLE-профиль

Соответствует Kotlin-профилю `Jointech709`:

```kotlin
serviceUuid = "0000fff0-0000-1000-8000-00805f9b34fb"
writeUuid   = "0000fff2-0000-1000-8000-00805f9b34fb"
notifyUuid  = "0000fff3-0000-1000-8000-00805f9b34fb"
```

Страница `/ble/`:

- по умолчанию показывает **все** BLE-устройства рядом (фильтр по сервису часто скрывает
  замки, которые не анонсируют `fff0`); кнопка «Искать только сервис fff0» включает строгий фильтр;
- пишет команду **чанками по 20 байт** (безопасно при MTU 23) с паузой 40 мс;
- если в характеристике есть `write`, использует `writeValueWithResponse`, иначе
  `writeValueWithoutResponse`;
- слушает `fff3`, если есть notify, и показывает ответы в журнале;
- даёт выбрать завершающий символ: нет / `LF` / `CRLF` (прошивки Jointech встречаются разные).

## Лог «на сервер» (мок)

Всё в одном месте — [`shared/logger.js`](shared/logger.js):

1. событие печатается в консоль клиента: `[log → server] {…}`;
2. отправляется `POST /api/log`, и `server.js` печатает его в консоль процесса.

События: `handoff_to_bluefy` (Mini App передал команду), `command_sent` (успешная запись
в `fff2`), `command_failed` (ошибка). Пароль везде замаскирован: `(ID,1,001,ELOCK,5,1,***)`.

Чтобы подключить настоящий бэкенд, замените `fetch` в `logToServer` на свой вызов — форма
события останется прежней. Если нужен полный текст команды в логе (аудит), передавайте
`payload.cmd` вместо `maskCommand(...)` — но учитывайте, что это секрет.

## Проверка

**Mini App (браузер/Telegram):**

- [ ] кнопка «QR» открывает нативный сканер, ID подставляется;
- [ ] при отказе от сканера открывается `scanner.html` (или ручной ввод);
- [ ] пароль маскируется, команда в предпросмотре `(ID,1,001,ELOCK,5,1,***)`;
- [ ] «Отправить в Bluefy» открывает `/go/`, затем Bluefy;
- [ ] в консоли появляется `[log → server] {event: "handoff_to_bluefy"}`.

**BLE (Bluefy + замок):**

- [ ] страница видит `navigator.bluetooth`;
- [ ] замок появляется в списке выбора;
- [ ] шаги «Подключение → Сервис fff0 → Запись fff2» доходят до конца;
- [ ] в журнале виден hex отправленных байт;
- [ ] появляется «Команда отправлена» и `[log → server] {event: "command_sent", status: "success"}`;
- [ ] в консоли `server.js` — то же событие (если страница открыта с dev-сервера).

Быстро открыть `/ble/` с готовой командой (desktop-Chrome, без Telegram):

```powershell
node -e "const s=Buffer.from(JSON.stringify({id:'865454000000001',cmd:'(865454000000001,1,001,ELOCK,5,1,123456)'})).toString('base64url');console.log('http://localhost:8080/ble/?p='+s)"
```

## Ограничения и заметки

- **Обратного канала нет.** Bluefy — отдельное приложение, Mini App не узнает об успехе.
  Факт отправки фиксирует лог `command_sent`. Если нужен статус в Telegram — придётся поднять
  настоящий сервер: BLE-страница пишет туда, бот/Mini App читают.
- **Пароль идёт в URL** (`/ble/?p=…`). Он base64url, а не шифрование, и остаётся в истории Bluefy.
  Для продакшена лучше передавать одноразовый токен, а команду отдавать сервером по токену.
- **iOS усыпляет BLE** при блокировке экрана/уходе в фон — отправляйте при активном экране.
- «Успех» = запись в `fff2` завершилась без исключения. Подтверждение по `fff3` пока только
  показывается в журнале; критерий успеха можно ужесточить в `reportSuccess()`.
- Bluefy нельзя сделать браузером по умолчанию — переход всегда по схеме `bluefy://`.
  Если iOS спросит подтверждение, его нужно принять. В оверлее Mini App есть три пути:
  «Открыть Bluefy ещё раз» (через `/go/`), «Открыть Bluefy напрямую» (якорь с жестом
  пользователя — обходит блокировку схем в WebView) и копирование deep link вручную.
