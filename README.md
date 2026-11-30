# bluefy-driver

Telegram Mini App водителя: **сверстан по нативному Android-приложению Stigma Driver**
(палитра и типографика из `ui/designSystem/theme`, экран «Информация о грузоперевозке»),
принимает **QR-код ЭПУ** и **пароль**, собирает команду
`(ID,1,001,ELOCK,5,1,PASSWORD)` и передаёт её в браузер **Bluefy**, где через Web Bluetooth
команда пишется в BLE-характеристику замка. При успешной записи отправляется системный лог
в бэкенд Stigma Driver — тот же контракт, что в Android-приложении (без токена остаётся
**мок: print** в консоль).

Mini App — это React-приложение (Vite + React 18 + TypeScript + MUI 5), исходники в
[`tg-app/`](tg-app), сборка кладётся в [`webapp/`](webapp).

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
| `tg-app/` | **Исходники Mini App**: React 18 + TypeScript + Vite + MUI 5 |
| `tg-app/src/data/shipment.ts` | мок перевозки (данные из Preview Android-экрана) |
| `webapp/` | **Сборка** Mini App (`npm run app:build`), её и открывает Telegram |
| `ble/` | Web Bluetooth-страница: подключение и запись в `fff2`, ack из `fff3` |
| `go/` | HTTPS-переходник на `bluefy://` |
| `shared/command.js` | UUID, формат команды, разбор QR, base64url (используют React и BLE) |
| `shared/systemLog.js` | **системный лог** — порт контракта Android (DTO + endpoint) |
| `shared/logger.js` | мок-лог событий — печать + `POST /api/log` |
| `shared/ui.css` | стили лендинга и BLE-страницы |
| `server.js` | dev-сервер без зависимостей, печатает лог-события |
| `tools/set-menu-button.js` | ставит Mini App кнопкой меню бота |

## Запуск

Нужен Node.js 18+.

```powershell
npm run app:install     # зависимости Mini App (tg-app)
npm run app:build       # сборка tg-app → webapp/
npm start
# Mini App : http://localhost:8080/webapp/
# BLE page : http://localhost:8080/ble/
# Mock log : POST http://localhost:8080/api/log → print
```

Разработка Mini App с hot-reload:

```powershell
npm run app:dev         # Vite на http://localhost:5173
```

В dev-режиме доступен только сам экран; переходы на `/ble/` и `/go/` проверяйте на сборке
через `npm start` (Vite не раздаёт соседние папки).

Telegram Mini Apps и Web Bluetooth требуют **HTTPS с доверенным сертификатом**
(исключение — `localhost`). Самоподписанный сертификат и `mkcert` не подойдут: ни
Telegram, ни Bluefy их не примут. Полученный `https://…` — это `BASE_URL`.

### Где взять HTTPS

Приложение полностью статическое (без токена системный лог печатается в консоль),
поэтому самый устойчивый путь — **статический хостинг**, а не туннель:

| Вариант | Плюсы | Минусы |
| --- | --- | --- |
| **GitHub Pages** | стабильный URL, HTTPS из коробки | нужен публичный репозиторий |
| **Netlify Drop** | перетащить папку, без git и CLI | аккаунт Netlify |
| **Vercel / Surge** | деплой одной командой | аккаунт |
| **localhost.run / tunnelmole** | без регистрации, для быстрого теста | URL живёт, пока открыт туннель, и меняется |

**GitHub Pages:**

Сначала соберите Mini App — Pages публикует только содержимое репозитория, а не ваш диск:

```powershell
npm run app:build
```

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

## Mini App (React)

Стек: **Vite + React 18 + TypeScript + MUI 5**. Выбор библиотеки — MUI, потому что
нативное приложение построено на Material 3: палитра, радиусы и типографика переносятся
один в один.

```
tg-app/src/
  palette.ts        цвета из ui/designSystem/theme/Color.kt
  theme.ts          createTheme: primary #28579D, радиусы 8/16/32, Type.kt
  icons.tsx         иконки из res/drawable (vector pathData → SVG)
  data/shipment.ts  мок перевозки + CommandsUtil/Status-логика
  components/       экран перевозки, диалоги команды/пароля, QR, snackbar
  telegram.ts       WebApp: ready/expand, openLink, нативный QR, haptics
  config.ts         apiBase и токен для Authorization
  App.tsx           сценарий: ЭПУ → команда → пароль → Bluefy
```

**Экран** повторяет `ShipmentDetailScreen.kt`: заголовок «Информация о грузоперевозке»,
ID перевозки со статусом-пилюлей, водитель, маршрут, карточка транспорта с ЭПУ и
круглыми кнопками разблокировки. Данные пока **мок** (как в Preview экрана) — заменяются
в [`tg-app/src/data/shipment.ts`](tg-app/src/data/shipment.ts) на `GetCurrentShipment`.

**Сценарий:**

1. Нажатие на замок ЭПУ → диалог «Выбор команды» (список из `CommandsUtil`:
   для 709A/PN01 в архиве — «Открыть замок» и «Разбудить ЭПУ», для остальных — по статусу).
2. Для `OPEN` — ввод пароля (вручную, маскированный предпросмотр команды).
3. «Отправить» → команда + контекст лога кодируются в `/ble/?p=…`, открывается `/go/`,
   затем Bluefy. Диалог перехода остаётся в Mini App с ручными фолбэками.
4. QR: сначала нативный сканер Telegram (`showScanQrPopup`), затем камерный fallback
   (`jsQR`) или ручной ввод ID.

Команды: `OPEN` → `(ID,1,001,ELOCK,5,1,PASSWORD)`, `WAKE_UP` → `(ID,1,001,BASE,1)` —
как в `CommandBuilder.kt`.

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

- открывает окно выбора **с фильтром по ID** (см. ниже), кнопка «Показать все устройства» —
  без фильтра (на случай, если замок не анонсирует имя);
- сначала пытается записать кадр **целиком** через `writeValueWithResponse` — так же, как
  нативное приложение делает один `writeCharacteristic`; если браузер отказался — чанки
  по 20 байт с паузой 40 мс;
- ответы из `fff3` склеивает в кадры `(...)` (порт `takeBleFrame()` из `BleFrameAssembler.kt`)
  и для `ELOCK,5` считает успехом кадр, оканчивающийся на `0)` (как `ResponseParser`);
  иначе показывает «Замок отклонил команду»;
- даёт выбрать завершающий символ: нет / `LF` / `CRLF` (прошивки Jointech встречаются разные).

### Можно ли подключиться без окна выбора?

Нет. По спецификации Web Bluetooth `requestDevice()` обязан вызываться из жеста
пользователя и **всегда** показывает системный chooser; `filters` только сужают список,
но не выбирают устройство. Это не ограничение Bluefy — так во всех браузерах.
`navigator.bluetooth.getDevices()` умеет подключаться к ранее разрешённым устройствам без
окна, но он есть только в Chromium и за флагами; в Bluefy его нет, поэтому на iOS окно
будет каждый раз.

Что реально можно — отфильтровать окно по ID. Jointech кладёт ID в рекламируемое имя
(в Android-коде `searchAndConnect` проверяет `device.name.contains(query)`), поэтому
`/ble/` передаёт такие `filters`:

- `{ name: id }`, `{ namePrefix: id }`, `{ namePrefix: ID_UPPER }`;
- префиксы моделей `JT709A`, `JT709`, `JT701` — если имя начинается с модели, а не с ID;
- `{ services: ['0000fff0-0000-1000-8000-00805f9b34fb'] }`.

В итоге в окне остаётся нужный замок (и, возможно, пара соседних). У Topflytech IMEI
лежит в **service data** (AD type `0x16`, «UUID» `0xDEAF`/`0xBEAF`), а фильтра по
service data в Web Bluetooth нет — таким устройствам доступен только режим «Показать все
устройства». Фильтра по MAC-адресу в Web Bluetooth тоже нет.

## Логи

### 1. Системный лог Stigma Driver (как в Android)

[`shared/systemLog.js`](shared/systemLog.js) — порт `SystemLogRepositoryImpl` /
`SystemLogService` / `SystemLogWriteDto`:

```
POST {apiBase}/driver-app/system-logs/create
Content-Type: application/json
Mobile-Application-Name: STIGMA_DRIVER
Authorization: <токен водителя>
```

DTO — все поля `SystemLogWriteDto`, `null` сериализуются:

```json
{
  "activeShipmentId": 1269729,
  "type": "UNLOCK_DEVICE_WITH_SHIPMENT_BLUETOOTH",
  "dateTime": "2026-11-30T12:34:56.789000000Z",
  "deviceId": "JT_7000313324",
  "intervalCurrent": null,
  "intervalOld": null,
  "intervalReportSecondsOld": null,
  "intervalReportSecondsCurrent": null,
  "vibrationCoefficientOld": null,
  "vibrationCoefficientCurrent": null,
  "alarmVibrationCoefficientOld": null,
  "alarmVibrationCoefficientCurrent": null
}
```

- Типы и маппинг как в `DeviceMapper.mapDeviceCommandToLogType` + `DomainLogType.UNKNOWN`:
  `OPEN` + перевозка → `UNLOCK_DEVICE_WITH_SHIPMENT_BLUETOOTH`, `OPEN` без перевозки →
  `UNLOCK_DEVICE_WITH_NO_SHIPMENT_BLUETOOTH`, `WAKE_UP` + перевозка →
  `WAKE_UP_DEVICE_WITH_SHIPMENT`, иначе лог не отправляется.
- Время — UTC с 9 знаками дробной части, как `DateTimeFormat.FULL_DATE_TIME`.
- Отправляется из `/ble/` **после успешной записи** (как `SendBluetoothCommandUseCase`).
  Mini App передаёт контекст в payload: `{ log: { type, shipmentId, apiBase, token } }`.
- `apiBase` по умолчанию `https://api.stigma.by`, переопределяется `?api=…` в ссылке
  Mini App или `VITE_API_BASE_URL` при сборке.
- `token` берётся из `?token=…` или `localStorage['stigma.driver.token']`. Без токена
  (или при ошибке сети) лог **не теряется** — печатается в консоль, как и требовалось.
  В проде токен должен выдавать бот/бэкенд по `initData`.
- Проверить реальный запрос локально: откройте Mini App как
  `/webapp/?api=http://localhost:8080&token=test-token` — после успешной отправки
  `/ble/` пошлёт DTO на `POST /driver-app/system-logs/create`, а `server.js`
  напечатает его с пометкой `[system log] Authorization: set`.

### 2. Мок-лог событий

[`shared/logger.js`](shared/logger.js): событие печатается в консоль клиента и уходит
`POST /api/log`, где `server.js` печатает его в консоль процесса.

События: `command_sent` (успешная запись в `fff2`, поле `ack`: `ok` / `none` + кадр
ответа), `command_rejected` (замок ответил ошибкой, обычно неверный пароль),
`command_failed` (ошибка транспорта). Пароль замаскирован: `(ID,1,001,ELOCK,5,1,***)`.

Чтобы подключить настоящий бэкенд к этому мок-логу, замените `fetch` в `logToServer` —
форма события останется прежней.

## Проверка

**Mini App (React, браузер/Telegram):**

- [ ] экран «Информация о грузоперевозке»: статус-пилюля, водитель, маршрут, транспорт, ЭПУ;
- [ ] нажатие на круглую кнопку замка открывает «Выбор команды»;
- [ ] «Далее» → пароль, предпросмотр `(ID,1,001,ELOCK,5,1,***)`;
- [ ] «Отправить» открывает `/go/` → Bluefy, в консоли `[stigma driver] handoff`;
- [ ] QR: нативный сканер Telegram, иначе камера (jsQR) или ручной ввод ID;
- [ ] для ЭПУ, которого нет в перевозке, команды доступны, лог уйдёт как NO_SHIPMENT.

**BLE (Bluefy + замок):**

- [ ] страница видит `navigator.bluetooth`;
- [ ] в окне выбора виден только нужный замок (фильтр по ID), либо он находится через
      «Показать все устройства»;
- [ ] шаги «Подключение → Сервис fff0 → Запись fff2» доходят до конца;
- [ ] в журнале виден hex отправленных байт;
- [ ] приходит кадр ответа `(...ELOCK,5...0)` и появляется «Команда отправлена»
      с `ack: "ok"`; при неверном пароле — «Замок отклонил команду»;
- [ ] в журнале есть строка «Системный лог …»: `отправлен (HTTP 200)` или
      `мок (нет apiBase/token)`;
- [ ] в консоли `server.js` — то же mock-событие (если страница открыта с dev-сервера).

Быстро открыть `/ble/` с готовой командой (desktop-Chrome, без Telegram):

```powershell
node -e "const s=Buffer.from(JSON.stringify({id:'865454000000001',cmd:'(865454000000001,1,001,ELOCK,5,1,123456)'})).toString('base64url');console.log('http://localhost:8080/ble/?p='+s)"
```

## Ограничения и заметки

- **Обратного канала нет.** Bluefy — отдельное приложение, Mini App не узнает об успехе.
  Факт отправки фиксирует лог `command_sent`. Если нужен статус в Telegram — придётся поднять
  настоящий сервер: BLE-страница пишет туда, бот/Mini App читают.
- **Пароль и токен идут в URL** (`/ble/?p=…`). Это base64url, а не шифрование, и остаётся
  в истории Bluefy. Для продакшена лучше передавать одноразовый токен, а команду отдавать
  сервером по токену.
- **CORS для системного лога.** Если `apiBase` — внешний домен (по умолчанию
  `api.stigma.by`), бэкенд должен разрешать CORS с origin Mini App и заголовки
  `Authorization`, `Mobile-Application-Name`, иначе браузер заблокирует запрос
  (нативное Android-приложение CORS не касается). В проде удобнее проксировать запрос
  через свой сервер.
- **iOS усыпляет BLE** при блокировке экрана/уходе в фон — отправляйте при активном экране.
- «Успех» = запись в `fff2` завершилась и, если включён notify, кадр `ELOCK,5` не содержит
  ошибки (`...0)`). Если замок ответил `...1)`, показывается «Замок отклонил команду».
  Без notify успех = успешная запись.
- **Данные перевозки в Mini App — мок.** Реальную `GetCurrentShipment` нужно подключить
  вместо [`tg-app/src/data/shipment.ts`](tg-app/src/data/shipment.ts), тогда же появится
  настоящий `activeShipmentId` для системного лога и токен водителя.
- Bluefy нельзя сделать браузером по умолчанию — переход всегда по схеме `bluefy://`.
  Если iOS спросит подтверждение, его нужно принять. В диалоге перехода Mini App есть
  «Открыть Bluefy ещё раз» (через `/go/`), «Открыть BLE-страницу без Bluefy» и
  копирование deep link вручную.
