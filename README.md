# bluefy-driver

Telegram Mini App водителя **Stigma Driver**: вход по номеру ТС и ключу, текущая
грузоперевозка с сервера, пароль ЭПУ с сервера, отправка команды через браузер **Bluefy**
(Web Bluetooth). UI сверстан по нативному Android-приложению (палитра, типографика, экран
перевозки), страница Bluefy — минимальная: выбор устройства и отправка.

```
Telegram Mini App (/webapp/, React + MUI)
  POST /driver-app/login            → Authorization: <type> <token>
  GET  /driver-app/shipments/current
  GET  /driver-app/devices/find-by-id?id=…   → mac + password
        │  команда + контекст лога → /ble/?p=…
        ▼
HTTPS-переходник (/go/)
        │  bluefy://open?url=…
        ▼
Bluefy · BLE-страница (/ble/)
  выбор устройства → запись по протоколу → ответ (ack)
        ▼
POST /driver-app/system-logs/create  (без токена — print в консоль)
```

На iOS Telegram не даёт Web Bluetooth и блокирует кастомные схемы, поэтому переход идёт
через HTTPS-страницу `/go/`, которая открывает `bluefy://open?url=…`. На Android Chrome
умеет Web Bluetooth сам — в Bluefy можно не переходить, открыв BLE-ссылку напрямую.

## Структура

| Путь | Что это |
| --- | --- |
| `tg-app/` | исходники Mini App: React 18 + TypeScript + Vite + MUI 5 |
| `tg-app/src/api.ts` | login / shipments / devices — контракт Android-приложения |
| `tg-app/src/components/LoginScreen.tsx` | вход: номер ТС, ключ, опционально URL сервера |
| `webapp/` | **сборка** Mini App (`npm run app:build`) |
| `ble/protocols.js` | протоколы Jointech 709A/AGAT/701 и Topflytech, фильтры, парсеры |
| `ble/ble.js` | минимальная страница: выбор устройства + отправка |
| `go/` | HTTPS-переходник на `bluefy://` |
| `shared/command.js` | base64url, формат команды, разбор QR |
| `shared/systemLog.js` | системный лог Stigma Driver (DTO как в Android) |
| `shared/ui.css` | стили лендинга и BLE-страницы |
| `server.js` | dev-сервер и локальная заглушка system-log эндпоинта |
| `tools/set-menu-button.js` | Mini App кнопкой меню бота |

## Запуск

Нужен Node.js 18+.

```powershell
npm run app:install     # зависимости Mini App
npm run app:build       # tg-app → webapp/
npm start
# Mini App  : http://localhost:8080/webapp/
# BLE page  : http://localhost:8080/ble/
# System log: POST http://localhost:8080/driver-app/system-logs/create → print
```

Разработка UI с hot-reload: `npm run app:dev` (Vite, `http://localhost:5173`). Переходы на
`/ble/` и `/go/` проверяйте на сборке через `npm start`.

Telegram Mini Apps и Web Bluetooth требуют **HTTPS с доверенным сертификатом**
(исключение — `localhost`). Самоподписанный сертификат не подойдёт.

### Где взять HTTPS

Приложение статическое, поэтому самый устойчивый путь — статический хостинг:

| Вариант | Плюсы | Минусы |
| --- | --- | --- |
| **GitHub Pages** | стабильный URL, HTTPS из коробки | нужен публичный репозиторий |
| **Netlify Drop** | перетащить папку, без git | аккаунт Netlify |
| **Vercel / Surge** | деплой одной командой | аккаунт |
| **localhost.run / tunnelmole** | без регистрации, для теста | URL живёт, пока открыт туннель |

**GitHub Pages:** сначала `npm run app:build`, затем публикуйте репозиторий:

```powershell
git init
git add .
git commit -m "bluefy-driver"
git branch -M main
git remote add origin https://github.com/<user>/bluefy-driver.git
git push -u origin main
```

Settings → Pages → Source: `Deploy from a branch` → `main` / `/ (root)` → Save.
Mini App URL: `https://<user>.github.io/bluefy-driver/webapp/`. Относительные ссылки
(`../ble/`, `../go/`) работают в подпапке.

**Без регистрации:**

```powershell
npm start
# во втором терминале:
ssh -R 80:localhost:8080 -o StrictHostKeyChecking=accept-new nokey@localhost.run
# либо
npx tunnelmole 8080
```

Microsoft Dev Tunnels в РФ часто недоступен: `*.devtunnels.ms` подменяется DNS-ом провайдера.

## Подключение к Telegram

1. [@BotFather](https://t.me/BotFather) → `/newapp` → Web App URL = `${BASE_URL}/webapp/`.
2. Либо кнопка меню:

```powershell
$env:TELEGRAM_BOT_TOKEN="123456:ABC..."
$env:MINI_APP_URL="https://your-domain.example/webapp/"
npm run menu
```

## Авторизация и API

Контракт повторяет Android-приложение:

- `POST /driver-app/login`
  - заголовок `DeviceName` (в Mini App: `Telegram <platform> <user_id>`)
  - тело `{ "vehicleNumber": "…", "pinCode": "…" }`
  - ответ `{ "token": "…", "type": "Bearer" }` → `Authorization: Bearer <token>`
- `GET /driver-app/shipments/current` — текущая перевозка.
- `GET /driver-app/devices/find-by-id?id=…` — карточка ЭПУ: `mac`, `password`,
  `activeShipmentId`, `type`.
- Заголовок `Mobile-Application-Name: STIGMA_DRIVER` во всех запросах.
- CORS у `api.stigma.by` разрешён (`Access-Control-Allow-Origin: *`, заголовки
  `authorization`, `devicename`, `mobile-application-name`) — Mini App может обращаться
  к API напрямую.
- Сессия хранится в `localStorage` (`stigma.driver.token`, `stigma.driver.userId`,
  `stigma.driver.apiBase`). На экране входа можно выбрать dev/preprod/prod URL.

**Пароль ЭПУ вводится не вручную, а приходит с сервера** в `DeviceDto.password` при
нажатии на замок. Если пароля нет — команда не отправляется, показывается ошибка.

## Устройства и протоколы

| Тип | Service / Write / Notify | Команда |
| --- | --- | --- |
| `JOINTECH_709A` | `fff0` / `fff2` / `fff3` | `(ID,1,001,ELOCK,5,1,PASSWORD)`<br>`(ID,1,001,BASE,1)` — пробуждение |
| `AGAT` | `fff1` / `fff2` / `fff3` | как 709A |
| `JOINTECH` (701) | `fff0` / `fff2` / `fff3`* | `(P43,PASSWORD,BY_<userId>)` |
| `TOPFLYTECH` | `27760001-999c-4d6a-9fc4-c7272be10900` / `27760003-…` | бинарный TFT: `60 07 DA <len> <password> <uniqueId×6>` |
| `PN_01` | NFC | не поддерживается в вебе |

\* 701 работает через закрытый KG-модуль («UUID не определены»), поэтому сервис `fff0`
взят по аналогии с Jointech 709A — проверьте на устройстве.

**ID и имена.** Префиксы `JT_`, `JT709A_`, `AG_`, `TF_`, `PN01_` вырезаются:

| Сервер | Имя в BLE | `commandId` |
| --- | --- | --- |
| `JT709A_794308003577` | `794308003577` | `794308003577` |
| `JT_8252651705` | `8252651705` | `8252651705` |
| `AG_000002402599` | `ESD01_2402599` | `000002402599` (с нулями, как в команде) |
| `TF_869487064557571` | `SolarGuar_7571` | `869487064557571` |

- **709A** — ID без префикса идёт и в фильтр, и в команду
  `(794308003577,1,001,ELOCK,5,1,PASSWORD)`;
- **AGAT** — в команду идёт серийник с ведущими нулями, а в BLE-имени — `ESD01_` + серийник
  без нулей;
- **701** — `commandId` только для фильтра и отображения, в команде
  `(P43,PASSWORD,BY_<userId>)`;
- **Topflytech** — `commandId` = IMEI для фильтра/отображения, в команде бинарный кадр.

Источник истины — **`DeviceDto.id`** из ответа `/driver-app/devices/find-by-id`
(он же лежит в списке ЭПУ на главном экране). Из него вырезаются префиксы, и это значение
используется и как имя для фильтра/сверки, и как ID в команде. `DeviceDto.mac` и
отсканированное значение для 709A/701 больше не используются.

Доступные команды (как `CommandsUtil`): для 709A в архиве — «Открыть замок» и
«Разбудить ЭПУ», в остальных статусах — только пробуждение; для остальных типов —
открытие только в архиве. `PN_01` показывается, но не отправляется (NFC).

## Mini App

`ShipmentDetailScreen.kt` на React/MUI: заголовок, ID перевозки со статусом, водитель,
маршрут, транспорт с ЭПУ. Кнопки «Сканировать ЭПУ», ввода пароля и лишних подсказок нет.

Сценарий: вход → перевозка → нажатие на круглую кнопку замка → запрос карточки ЭПУ с
сервера → «Выбор команды» → команда уходит в Bluefy. Данные для BLE и лога кодируются в
`/ble/?p=…`.

## Bluefy: минимум и фильтрация

Страница `/ble/` содержит только тип/ожидаемое имя ЭПУ, статус и две кнопки. Никаких
журналов, предпросмотра команд и настроек.

**Фильтры Web Bluetooth** строятся по фактическим именам рекламы:

| Тип | Что уходит в `filters` |
| --- | --- |
| 709A | `794308003577`, `JT709A_794308003577`, `JT_794308003577` |
| 701 | `8252651705`, `JT_8252651705` |
| AGAT | `ESD01_2402599`, `ESD01_000002402599`, `ESD_…` |
| Topflytech | `SolarGuar_7571`, `SolarGuard…`, сервис `27760001-…` |

Сервисный фильтр `fff0` для Jointech **не добавляется** — он матчит все замки с этим
сервисом, из-за чего в отфильтрованном списке появлялись чужие устройства.

Bluefy на iOS часто игнорирует фильтры по имени (W3C #624) и показывает все nearby-
устройства, в том числе безымянные (только UUID). Поэтому страница показывает ожидаемое
имя (`Jointech 709A · имя 794308003577`), проверяет имя выбранного устройства и при
несовпадении **не подключается**. Кнопка «Список всех устройств» всегда доступна и
открывает chooser без фильтра.

Убрать системное окно нельзя: Web Bluetooth требует жест пользователя и всегда показывает
chooser. `filters` только сужают список.

## Системный лог

`shared/systemLog.js` — порт `SystemLogRepositoryImpl` / `SystemLogWriteDto`:

```
POST {apiBase}/driver-app/system-logs/create
Content-Type: application/json
Mobile-Application-Name: STIGMA_DRIVER
Authorization: <токен водителя>
```

DTO: `activeShipmentId`, `type`, `dateTime` (UTC, 9 знаков дробной части), `deviceId`,
`interval*`, `vibration*` (null сериализуются).

Типы: `UNLOCK_DEVICE_WITH_SHIPMENT_BLUETOOTH`, `UNLOCK_DEVICE_WITH_NO_SHIPMENT_BLUETOOTH`,
`WAKE_UP_DEVICE_WITH_SHIPMENT` — как `DeviceMapper.mapDeviceCommandToLogType`.

Отправляется из `/ble/` после успешной записи (как `SendBluetoothCommandUseCase`).
Mini App передаёт контекст в payload: `{ log: { type, deviceId, shipmentId, apiBase, token } }`.

Если `apiBase` указывает на `server.js` (локальная заглушка), он напечатает DTO с
`[system log] Authorization: set`. При ошибке сети или отсутствии токена лог просто
печатается в консоль.

## Проверка

**Mini App:**

- [ ] неверный ключ → «Неверный номер транспортного средства или ключ»;
- [ ] вход → загружается текущая перевозка, сессия сохраняется после перезапуска;
- [ ] нажатие на замок подтягивает ЭПУ с сервера (без ввода пароля);
- [ ] «Выбор команды» соответствует статусу и типу ЭПУ;
- [ ] для 709A в payload `commandId` = ID без префикса (`794308003577`); для AGAT —
      серийник; для 701/TFT — ID без `JT_`/`TF_`;
- [ ] PN_01 показывает ошибку про NFC.

**Bluefy:**

- [ ] страница минимальная: статус + одна кнопка;
- [ ] для 709A фильтр по имени (`794308003577`, `JT709A_…`, `JT_…`); кнопка
      «Список всех устройств» всегда на экране и открывает chooser без фильтра;
- [ ] при выборе чужого устройства страница пишет «Выбрано другое устройство…» и
      не подключается;
- [ ] запись проходит, приходит ack; неверный пароль → «Замок отклонил команду»;
- [ ] в консоли/на сервере появляется системный лог.

## Ограничения

- **Пароль и токен идут в URL** (`/ble/?p=…`, base64url — не шифрование) и остаются в
  истории Bluefy. Для продакшена лучше одноразовый токен и выдача команды сервером.
- **Обратного канала из Bluefy нет**: Mini App не узнаёт результат; факт успеха фиксирует
  системный лог.
- **CORS**: у текущего API разрешён; если политика изменится, понадобится прокси.
- **701**: UUID сервиса взяты по аналогии — требуется проверка на реальном замке.
- **Bluefy может игнорировать фильтры** — предусмотрен переход на полный список устройств.
- iOS усыпляет BLE при блокировке экрана — отправляйте при активном экране.
