'use strict';

/**
 * Мини-сервер без зависимостей:
 *   - раздаёт статику (webapp/, ble/, go/);
 *   - принимает POST /api/log и печатает событие в консоль.
 *
 * POST /api/log — это и есть «мок сервера логов». Когда появится настоящий
 * бэкенд, замените печать на запись в БД/лог-сервис, контракт события
 * не меняется (см. shared/logger.js).
 */

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 8080;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

function send(res, status, body, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
}

/** Читает JSON-тело запроса (с защитой от переполнения). */
function readJsonBody(req, onDone) {
  let body = '';
  let tooLarge = false;

  req.on('data', (chunk) => {
    if (tooLarge) return;
    body += chunk;
    if (body.length > 64 * 1024) {
      tooLarge = true;
      req.destroy();
    }
  });

  req.on('end', () => {
    if (tooLarge) return;
    let entry = body;
    try {
      entry = JSON.parse(body);
    } catch {
      /* оставляем как текст */
    }
    onDone(entry);
  });
}

/** Мок серверного лога событий: печатаем в консоль процесса. */
function handleLog(req, res) {
  if (req.method !== 'POST') return send(res, 405, 'Method Not Allowed');

  readJsonBody(req, (entry) => {
    console.log(
      '[server log]',
      typeof entry === 'string' ? entry : JSON.stringify(entry, null, 2)
    );
    res.writeHead(204, { 'Cache-Control': 'no-store' });
    res.end();
  });
}

/**
 * Локальная заглушка SystemLogService: POST /driver-app/system-logs/create.
 * Чтобы проверить реальный запрос, откройте Mini App с
 * ?api=http://localhost:8080&token=test-token — BLE-страница отправит DTO сюда.
 */
function handleSystemLog(req, res) {
  if (req.method !== 'POST') return send(res, 405, 'Method Not Allowed');

  readJsonBody(req, (entry) => {
    const auth = req.headers.authorization ? 'set' : 'absent';
    console.log(
      '[system log]',
      `Authorization: ${auth}`,
      typeof entry === 'string' ? entry : JSON.stringify(entry, null, 2)
    );

    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    res.end(JSON.stringify({ success: true }));
  });
}

function serveStatic(pathname, res) {
  if (pathname.endsWith('/')) pathname += 'index.html';

  // '.' + '/webapp/app.js' → внутрь ROOT; вылезти наружу не даст проверка ниже
  const filePath = path.resolve(ROOT, '.' + pathname);
  if (filePath !== ROOT && !filePath.startsWith(ROOT + path.sep)) {
    return send(res, 403, 'Forbidden');
  }

  fs.stat(filePath, (err, stat) => {
    if (!err && stat.isDirectory()) {
      res.writeHead(301, { Location: pathname + '/' });
      return res.end();
    }
    if (err || !stat.isFile()) return send(res, 404, 'Not found');

    res.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  let url;
  try {
    url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  } catch {
    return send(res, 400, 'Bad Request');
  }

  if (url.pathname === '/api/log') return handleLog(req, res);
  if (url.pathname === '/driver-app/system-logs/create') return handleSystemLog(req, res);

  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return send(res, 400, 'Bad Request');
  }

  serveStatic(pathname, res);
});

server.listen(PORT, () => {
  console.log('');
  console.log('  bluefy-driver · dev server');
  console.log(`  Mini App : http://localhost:${PORT}/webapp/`);
  console.log(`  BLE page : http://localhost:${PORT}/ble/`);
  console.log(`  Mock log : POST http://localhost:${PORT}/api/log → print`);
  console.log('');
  console.log('  Telegram/Bluefy требуют HTTPS. Варианты:');
  console.log('    • статический хостинг (GitHub Pages / Netlify) — см. README');
  console.log('    • ssh -R 80:localhost:' + PORT + ' nokey@localhost.run');
  console.log('    • npx tunnelmole ' + PORT);
  console.log('');
});
