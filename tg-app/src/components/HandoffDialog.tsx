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

/** Минимальный диалог: команда готова, открываем Bluefy. */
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
        <Typography variant="subtitle1">Bluefy</Typography>

        <Box sx={{ height: 8 }} />

        <Typography variant="body2" sx={{ color: colors.grey50 }}>
          Команда для <b>{deviceId}</b> готова. Откройте Bluefy и выберите замок.
        </Typography>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mt: 3 }}>
          <Button variant="contained" fullWidth onClick={() => openExternal(goUrl)}>
            Открыть Bluefy
          </Button>
          <Button variant="outlined" fullWidth onClick={() => onCopy(deepLink)}>
            Скопировать ссылку
          </Button>
          <Button variant="text" fullWidth onClick={onClose}>
            Закрыть
          </Button>
        </Box>
      </Box>
    </Dialog>
  );
}
