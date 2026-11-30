import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import Typography from '@mui/material/Typography';
import { colors } from '../palette';
import { openExternal } from '../telegram';

interface HandoffDialogProps {
  open: boolean;
  deviceId: string;
  bleUrl: string;
  goUrl: string;
  onClose: () => void;
  onCopy: (text: string) => void;
}

/** Диалог после передачи команды в Bluefy — с ручными фолбэками. */
export default function HandoffDialog({
  open,
  deviceId,
  bleUrl,
  goUrl,
  onClose,
  onCopy,
}: HandoffDialogProps) {
  const deepLink = `bluefy://open?url=${encodeURIComponent(bleUrl)}`;

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <Box sx={{ p: 3 }}>
        <Typography variant="subtitle1">Открываем Bluefy…</Typography>

        <Box sx={{ height: 8 }} />

        <Typography variant="body2" sx={{ color: colors.grey50 }}>
          Команда для <b>{deviceId}</b> передаётся в браузер Bluefy. Подтвердите
          переход, если iOS спросит.
        </Typography>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mt: 3 }}>
          <Button variant="contained" fullWidth onClick={() => openExternal(goUrl)}>
            Открыть Bluefy ещё раз
          </Button>
          <Button variant="outlined" fullWidth onClick={() => openExternal(bleUrl)}>
            Открыть BLE-страницу без Bluefy
          </Button>
          <Button variant="outlined" fullWidth onClick={() => onCopy(deepLink)}>
            Скопировать deep link Bluefy
          </Button>
          <Button variant="text" fullWidth onClick={onClose}>
            Закрыть
          </Button>
        </Box>

        <Box sx={{ mt: 2, p: 1.5, bgcolor: colors.grey95, borderRadius: 1 }}>
          <Typography variant="caption" sx={{ color: colors.grey50 }}>
            Bluefy нельзя назначить браузером по умолчанию. Если переход не сработал,
            скопируйте deep link и вставьте его в адресную строку Bluefy или Safari.
          </Typography>
        </Box>
      </Box>
    </Dialog>
  );
}
