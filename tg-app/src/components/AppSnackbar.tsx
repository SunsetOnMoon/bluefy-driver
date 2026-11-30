import Box from '@mui/material/Box';
import Snackbar from '@mui/material/Snackbar';
import Typography from '@mui/material/Typography';
import { ErrorIcon, InfoIcon, SuccessIcon } from '../icons';
import { colors } from '../palette';
import type { SnackbarKind, SnackbarState } from '../types';

const META: Record<
  SnackbarKind,
  { bg: string; border: string; color: string; icon: typeof SuccessIcon }
> = {
  success: {
    bg: '#E9F5EA',
    border: colors.green,
    color: colors.green,
    icon: SuccessIcon,
  },
  error: {
    bg: '#F9DEDC',
    border: colors.red40,
    color: colors.red40,
    icon: ErrorIcon,
  },
  info: {
    bg: '#F2F7FA',
    border: colors.info,
    color: colors.info,
    icon: InfoIcon,
  },
};

interface AppSnackbarProps {
  snack: SnackbarState | null;
  onClose: () => void;
}

/** StigmaSnackbar: цветная плашка с иконкой и рамкой. */
export default function AppSnackbar({ snack, onClose }: AppSnackbarProps) {
  const kind = snack?.kind ?? 'info';
  const meta = META[kind];
  const Icon = meta.icon;

  return (
    <Snackbar
      open={Boolean(snack)}
      autoHideDuration={4000}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1.25,
          maxWidth: 560,
          px: 2,
          py: 1,
          bgcolor: meta.bg,
          border: `1px solid ${meta.border}`,
          borderRadius: '4px',
          boxShadow: '0px 2px 6px rgba(0,0,0,0.12)',
        }}
      >
        <Icon sx={{ color: meta.color, fontSize: 24 }} />
        <Typography variant="body2" sx={{ color: colors.black10 }}>
          {snack?.message}
        </Typography>
      </Box>
    </Snackbar>
  );
}
