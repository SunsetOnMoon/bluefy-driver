import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { buildCommand, isValidPassword, maskCommand } from '../../../shared/command.js';
import { buildDeviceCommand } from '../commands';
import { EyeIcon, EyeOffIcon, LockIcon } from '../icons';
import { colors } from '../palette';
import type { CommandKind } from '../types';

interface SendCommandDialogProps {
  open: boolean;
  deviceId: string;
  kind: CommandKind;
  onClose: () => void;
  onConfirm: (password: string) => void;
}

/**
 * Шаг ввода пароля перед переходом в Bluefy.
 * В Android-приложении пароль приходит из конфигурации команды; в Mini App
 * он вводится вручную (по ТЗ).
 */
export default function SendCommandDialog({
  open,
  deviceId,
  kind,
  onClose,
  onConfirm,
}: SendCommandDialogProps) {
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (open) {
      setPassword('');
      setVisible(false);
      setTouched(false);
    }
  }, [open]);

  const needsPassword = kind === 'OPEN';
  const valid = !needsPassword || isValidPassword(password);
  const errorText =
    needsPassword && touched && !valid
      ? password
        ? 'Пароль: печатные ASCII-символы без пробелов, до 64 знаков.'
        : 'Поле не заполнено'
      : '';

  const preview = needsPassword
    ? maskCommand(buildCommand({ id: deviceId, password: password || 'x' }))
    : buildDeviceCommand(kind, deviceId, '');

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <Box sx={{ p: 3 }}>
        <Typography variant="subtitle1">
          {kind === 'OPEN' ? 'Открытие замка' : 'Пробуждение ЭПУ'}
        </Typography>

        <Box sx={{ height: 16 }} />

        <Box sx={{ display: 'flex', alignItems: 'center' }}>
          <LockIcon sx={{ color: colors.grey35 }} />
          <Typography variant="body1" sx={{ ml: 1, wordBreak: 'break-all' }}>
            {deviceId}
          </Typography>
        </Box>

        <Box sx={{ height: 16 }} />

        <Typography variant="body2" sx={{ color: colors.grey50 }}>
          Команда
        </Typography>
        <Box
          component="pre"
          sx={{
            m: 0,
            mt: 1,
            p: 1.5,
            bgcolor: colors.grey95,
            borderRadius: 1,
            fontFamily:
              'ui-monospace, "SF Mono", SFMono-Regular, Menlo, Consolas, monospace',
            fontSize: 14,
            lineHeight: 1.5,
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-all',
          }}
        >
          {preview}
        </Box>

        <Box sx={{ height: 16 }} />

        {needsPassword ? (
          <>
            <TextField
              fullWidth
              label="Пароль замка"
              type={visible ? 'text' : 'password'}
              value={password}
              autoComplete="off"
              spellCheck={false}
              error={Boolean(errorText)}
              helperText={errorText || ' '}
              onChange={(event) => {
                setPassword(event.target.value);
                setTouched(true);
              }}
              inputProps={{
                autoCapitalize: 'off',
                autoCorrect: 'off',
              }}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      edge="end"
                      aria-label={visible ? 'Скрыть пароль' : 'Показать пароль'}
                      onClick={() => setVisible((value) => !value)}
                    >
                      {visible ? <EyeOffIcon /> : <EyeIcon />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />
            <Typography variant="caption" sx={{ color: colors.grey50 }}>
              Пароль вводится вручную, нигде не сохраняется и в лог не попадает.
            </Typography>
          </>
        ) : (
          <Typography variant="body2" sx={{ color: colors.grey50 }}>
            Пароль не требуется.
          </Typography>
        )}

        <Box sx={{ height: 24 }} />

        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1.5 }}>
          <Button variant="outlined" onClick={onClose}>
            Закрыть
          </Button>
          <Button variant="contained" disabled={!valid} onClick={() => onConfirm(password)}>
            Отправить
          </Button>
        </Box>

        <Typography
          variant="caption"
          sx={{ display: 'block', mt: 1.5, color: colors.grey50 }}
        >
          Откроется Bluefy — только он поддерживает Web Bluetooth на iOS.
        </Typography>
      </Box>
    </Dialog>
  );
}
