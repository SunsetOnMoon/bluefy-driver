import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import Typography from '@mui/material/Typography';
import { colors } from '../palette';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  text: string;
  confirmText?: string;
  onClose: () => void;
  onConfirm: () => void;
}

export default function ConfirmDialog({
  open,
  title,
  text,
  confirmText = 'Выйти',
  onClose,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <Box sx={{ p: 3 }}>
        <Typography variant="subtitle1">{title}</Typography>
        <Box sx={{ height: 16 }} />
        <Typography variant="body2" sx={{ color: colors.grey50 }}>
          {text}
        </Typography>
        <Box sx={{ height: 24 }} />
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1.5 }}>
          <Button variant="outlined" onClick={onClose}>
            Отмена
          </Button>
          <Button variant="contained" onClick={onConfirm}>
            {confirmText}
          </Button>
        </Box>
      </Box>
    </Dialog>
  );
}
