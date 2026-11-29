# Покажи куди натискати — Discord Activity

Вбудована Discord Activity для спільного перегляду екрана з анотаціями: курсор, малювання, стрілка, рамка та очищення.

## Важливе обмеження Discord

Activity працює всередині iframe. У цьому середовищі прямий `getDisplayMedia()` недоступний/не гарантований, тому захоплення екрана винесене на звичайну вебсторінку `/share.html`. Це не програма: учасник відкриває сторінку в браузері й дозволяє показ екрана. Сама Activity залишається в Discord, приймає відеокадри та синхронізує позначки.

## Потрібно

- Discord Developer Portal application з увімкненими Activities.
- Хостинг із HTTPS та підтримкою WebSocket (наприклад, Render Web Service).
- Node.js 20+ для локального запуску.

## Налаштування Discord

1. Створи Application у https://discord.com/developers/applications.
2. Скопіюй Application ID.
3. У `Activities` увімкни `Enable Activities`.
4. У `URL Mappings` додай mapping: Prefix `/` → Target `YOUR-HOSTNAME` (без `https://`, наприклад `pointer-app.onrender.com`).
5. У `Supported Platforms` увімкни Desktop. Для мобільних тестуй окремо.
6. Для тесту Activity запускається з Activity Shelf у голосовому каналі. Увімкни Developer Mode, якщо застосунок ще не опублікований.

## Деплой

Завантаж цей проєкт у приватний GitHub-репозиторій і створи Web Service на Render:

- Build command: `npm install && npm run build`
- Start command: `npm start`
- Environment variables:
  - `VITE_CLIENT_ID` = `1576651976295325797` (твій Application ID)
  - `VITE_PUBLIC_APP_URL` = повний HTTPS URL сервісу, наприклад `https://pointer-app.onrender.com`

Після деплою перевір `https://YOUR-HOST/health` — має повернути `{"ok":true}`.

## Локальний запуск

1. Скопіюй `.env.example` у `.env` — Application ID уже вписаний.
2. `npm install`
3. `npm run build`
4. `npm start`

Для локального тесту Discord Activity потрібен HTTPS-тунель і URL Mapping на цей хост; звичайний `localhost` у Discord iframe не працюватиме.

## Як користуватися

1. Увійдіть у голосовий канал Discord.
2. Запусти Activity через Activity Shelf.
3. Людина, яка показує екран, натискає `Поділитися своїм екраном`.
4. У відкритій вкладці натискає `Вибрати екран` і дозволяє захоплення.
5. Учасники Activity вибирають `Курсор`, `Малювати`, `Стрілка` або `Рамка`.

## Примітки безпеки

Це прототип для приватного сервера. Кімната використовує ID екземпляра Activity як ключ маршрутизації, але сервер не перевіряє членство в Discord. Не використовуй його для приватного/чутливого вмісту на публічному хості без додавання автентифікації, випадкового секрету кімнати та обмежень доступу. Потік передається через WebSocket; аудіо не передається.
