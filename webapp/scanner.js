/**
 * Камерный сканер QR (fallback к нативному сканеру Telegram).
 * Использует jsQR с CDN. Распознанный текст уходит в extractDeviceId(),
 * ID кладётся в sessionStorage и мы возвращаемся на главный экран.
 */

import { extractDeviceId } from '../shared/command.js';

const video = document.getElementById('video');
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });
const hint = document.getElementById('hint');
const retryBtn = document.getElementById('retry');

let stream = null;
let timer = null;
let stopped = false;

retryBtn.addEventListener('click', () => location.reload());

start();

async function start() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    return fail('Камера недоступна в этом браузере. Введите ID вручную.');
  }
  if (typeof window.jsQR !== 'function') {
    return fail('Не загрузилась библиотека QR. Проверьте интернет и обновите страницу.');
  }

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
      audio: false,
    });
  } catch (err) {
    return fail(
      err && err.name === 'NotAllowedError'
        ? 'Нет доступа к камере. Разрешите его в настройках и попробуйте снова.'
        : 'Не удалось включить камеру. Попробуйте ещё раз.'
    );
  }

  video.srcObject = stream;
  try {
    await video.play();
  } catch {
    /* автоплей не критичен */
  }

  hint.textContent = 'Наведите камеру на QR-код';
  timer = setTimeout(tick, 250);
}

function tick() {
  if (stopped) return;

  if (video.readyState >= 2 && video.videoWidth > 0) {
    const width = video.videoWidth;
    const height = video.videoHeight;

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    ctx.drawImage(video, 0, 0, width, height);

    let frame = null;
    try {
      frame = ctx.getImageData(0, 0, width, height);
    } catch {
      /* CORS не грозит, но на всякий случай */
    }

    if (frame) {
      const code = window.jsQR(frame.data, width, height, {
        inversionAttempts: 'dontInvert',
      });
      if (code && code.data) {
        finish(code.data);
        return;
      }
    }
  }

  timer = setTimeout(tick, 150);
}

function finish(text) {
  stopped = true;
  stop();

  const id = extractDeviceId(text);
  if (!id) {
    fail(`QR распознан, но ID не найден: «${String(text).slice(0, 60)}»`);
    return;
  }

  sessionStorage.setItem('bluefy.scannedId', id);
  hint.textContent = `ID: ${id}`;
  location.replace('./');
}

function fail(message) {
  stopped = true;
  stop();
  hint.textContent = message;
  hint.classList.add('hint--error');
  retryBtn.hidden = false;
}

function stop() {
  clearTimeout(timer);
  if (stream) stream.getTracks().forEach((track) => track.stop());
  stream = null;
  video.srcObject = null;
}
