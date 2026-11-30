import { useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import IconButton from '@mui/material/IconButton';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import jsQR from 'jsqr';
import { extractDeviceId, isValidId } from '../../../shared/command.js';
import { CloseIcon, QrIcon } from '../icons';
import { colors } from '../palette';

interface QrScannerDialogProps {
  open: boolean;
  onClose: () => void;
  onDetected: (value: string) => void;
}

/** Камерный сканер (fallback, если нативный сканер Telegram недоступен). */
export default function QrScannerDialog({
  open,
  onClose,
  onDetected,
}: QrScannerDialogProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const stoppedRef = useRef(false);
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;

  const [error, setError] = useState('');
  const [manual, setManual] = useState(false);
  const [manualId, setManualId] = useState('');
  const [manualError, setManualError] = useState('');

  useEffect(() => {
    if (!open) return;

    stoppedRef.current = false;
    setError('');
    setManual(false);
    setManualId('');
    setManualError('');
    let cancelled = false;

    const stopStream = () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      if (videoRef.current) videoRef.current.srcObject = null;
    };

    const tick = () => {
      if (cancelled || stoppedRef.current) return;

      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (video && canvas && video.readyState >= 2 && video.videoWidth > 0) {
        const width = video.videoWidth;
        const height = video.videoHeight;

        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }

        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (context) {
          context.drawImage(video, 0, 0, width, height);
          try {
            const frame = context.getImageData(0, 0, width, height);
            const code = jsQR(frame.data, width, height, {
              inversionAttempts: 'dontInvert',
            });
            if (code?.data) {
              const id = extractDeviceId(code.data);
              if (id) {
                stoppedRef.current = true;
                stopStream();
                onDetectedRef.current(code.data);
                return;
              }
            }
          } catch {
            /* пропускаем кадр */
          }
        }
      }

      timerRef.current = window.setTimeout(tick, 150);
    };

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Камера недоступна в этом браузере. Введите ID вручную.');
        setManual(true);
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          try {
            await videoRef.current.play();
          } catch {
            /* автоплей не критичен */
          }
        }
        tick();
      } catch {
        if (!cancelled) {
          setError('Не удалось открыть камеру. Введите ID вручную.');
          setManual(true);
        }
      }
    };

    void start();

    return () => {
      cancelled = true;
      stoppedRef.current = true;
      stopStream();
    };
  }, [open]);

  const submitManual = () => {
    const value = manualId.trim();
    if (!value) {
      setManualError('Поле не заполнено');
      return;
    }
    if (!isValidId(value)) {
      setManualError('ID: латиница, цифры, точка, дефис, подчёркивание — до 32 символов.');
      return;
    }
    setManualError('');
    onDetected(value);
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <Box sx={{ p: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center' }}>
          <QrIcon sx={{ color: colors.grey35 }} />
          <Typography variant="subtitle1" sx={{ ml: 1, flex: 1 }}>
            Сканирование QR
          </Typography>
          <IconButton aria-label="Закрыть" onClick={onClose} size="small">
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>

        <Box sx={{ height: 16 }} />

        <Box
          sx={{
            position: 'relative',
            aspectRatio: '3 / 4',
            bgcolor: '#000',
            borderRadius: 1,
            overflow: 'hidden',
          }}
        >
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
          <Box
            sx={{
              position: 'absolute',
              inset: '18% 14%',
              borderRadius: '16px',
              border: '3px solid rgba(255,255,255,0.9)',
              boxShadow: '0 0 0 999px rgba(0,0,0,0.42)',
            }}
          />
          <Box
            sx={{
              position: 'absolute',
              left: 14,
              right: 14,
              bottom: 14,
              py: 1,
              px: 1.5,
              borderRadius: 1.5,
              bgcolor: 'rgba(10,12,18,0.72)',
              textAlign: 'center',
            }}
          >
            <Typography variant="body2" sx={{ color: '#fff' }}>
              {error || 'Наведите камеру на QR-код ЭПУ'}
            </Typography>
          </Box>
        </Box>

        <canvas ref={canvasRef} style={{ display: 'none' }} />

        <Box sx={{ height: 16 }} />

        {!manual ? (
          <Button variant="outlined" fullWidth onClick={() => setManual(true)}>
            Ввести ID вручную
          </Button>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <TextField
              fullWidth
              label="ID ЭПУ"
              value={manualId}
              autoComplete="off"
              spellCheck={false}
              error={Boolean(manualError)}
              helperText={manualError || ' '}
              onChange={(event) => {
                setManualId(event.target.value);
                setManualError('');
              }}
            />
            <Button variant="contained" fullWidth onClick={submitManual}>
              Подтвердить
            </Button>
          </Box>
        )}
      </Box>
    </Dialog>
  );
}
