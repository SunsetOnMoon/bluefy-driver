import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import Radio from '@mui/material/Radio';
import Typography from '@mui/material/Typography';
import { LockIcon } from '../icons';
import { colors } from '../palette';
import { COMMAND_NAMES } from '../data/shipment';
import type { CommandKind } from '../types';

interface CommandDialogProps {
  open: boolean;
  deviceId: string;
  options: CommandKind[];
  onClose: () => void;
  onNext: (kind: CommandKind) => void;
}

/** ChooseCommandDialog.kt. */
export default function CommandDialog({
  open,
  deviceId,
  options,
  onClose,
  onNext,
}: CommandDialogProps) {
  const [selected, setSelected] = useState<CommandKind | null>(null);

  useEffect(() => {
    if (open) setSelected(null);
  }, [open]);

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <Box sx={{ p: 3 }}>
        <Typography variant="subtitle1">Выбор команды</Typography>

        <Box sx={{ height: 24 }} />

        <Box sx={{ display: 'flex', alignItems: 'center' }}>
          <LockIcon sx={{ color: colors.grey35 }} />
          <Typography variant="body1" sx={{ ml: 1, wordBreak: 'break-all' }}>
            {deviceId}
          </Typography>
        </Box>

        <Box sx={{ height: 24 }} />

        {options.map((kind) => (
          <Box
            key={kind}
            onClick={() => setSelected(kind)}
            sx={{
              display: 'flex',
              alignItems: 'center',
              mb: 2,
              py: 1,
              px: 1,
              border: `1px solid ${colors.grey90}`,
              borderRadius: '4px',
              bgcolor: selected === kind ? colors.blue90 : colors.grey95,
              cursor: 'pointer',
            }}
          >
            <Radio
              checked={selected === kind}
              onChange={() => setSelected(kind)}
              size="small"
            />
            <Typography variant="body2" sx={{ color: colors.black15 }}>
              {COMMAND_NAMES[kind]}
            </Typography>
          </Box>
        ))}

        <Box sx={{ height: 3 }} />

        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1.5 }}>
          <Button variant="outlined" onClick={onClose}>
            Закрыть
          </Button>
          {selected && (
            <Button variant="contained" onClick={() => onNext(selected)}>
              Далее
            </Button>
          )}
        </Box>
      </Box>
    </Dialog>
  );
}
