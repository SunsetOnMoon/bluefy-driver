import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Link from '@mui/material/Link';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { API_URLS, DEFAULT_API_URL } from '../config';
import { EyeIcon, EyeOffIcon, LockIcon } from '../icons';
import { colors } from '../palette';

export interface LoginValues {
  vehicleNumber: string;
  pinCode: string;
  apiBase: string;
}

interface LoginScreenProps {
  loading: boolean;
  onSubmit: (values: LoginValues) => void;
}

/** LoginScreen.kt: номер ТС + ключ, опционально URL сервера. */
export default function LoginScreen({ loading, onSubmit }: LoginScreenProps) {
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [apiBase, setApiBase] = useState<string>(DEFAULT_API_URL);
  const [showUrl, setShowUrl] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [errors, setErrors] = useState<{ vehicle?: boolean; pin?: boolean }>({});

  const submit = () => {
    const next = {
      vehicle: !vehicleNumber.trim(),
      pin: !pinCode.trim(),
    };
    setErrors(next);
    if (next.vehicle || next.pin) return;

    onSubmit({
      vehicleNumber: vehicleNumber.trim(),
      pinCode: pinCode.trim(),
      apiBase,
    });
  };

  return (
    <Box
      sx={{
        minHeight: '100dvh',
        bgcolor: colors.white,
        px: 2,
        pt: 9,
        pb: 4,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <Box
        sx={{
          width: 72,
          height: 72,
          mx: 'auto',
          borderRadius: 3,
          bgcolor: colors.blue40,
          color: colors.white,
          display: 'grid',
          placeItems: 'center',
          boxShadow: '0 10px 28px rgba(40, 87, 157, 0.30)',
        }}
      >
        <LockIcon sx={{ fontSize: 40 }} />
      </Box>

      <Typography
        variant="h6"
        sx={{ mt: 3, textAlign: 'center', fontWeight: 500 }}
      >
        Вход в аккаунт
      </Typography>

      <Box sx={{ height: 40 }} />

      {showUrl && (
        <TextField
          select
          fullWidth
          label="URL сервера"
          value={apiBase}
          onChange={(event) => setApiBase(event.target.value)}
          sx={{ mb: 2 }}
        >
          {API_URLS.map((url) => (
            <MenuItem key={url} value={url}>
              {url}
            </MenuItem>
          ))}
        </TextField>
      )}

      <TextField
        fullWidth
        label="Номер транспортного средства"
        value={vehicleNumber}
        autoComplete="username"
        error={Boolean(errors.vehicle)}
        helperText={errors.vehicle ? 'Поле не заполнено' : ' '}
        onChange={(event) => setVehicleNumber(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') submit();
        }}
        inputProps={{ autoCapitalize: 'characters' }}
      />

      <TextField
        fullWidth
        label="Ключ"
        type={showKey ? 'text' : 'password'}
        value={pinCode}
        autoComplete="current-password"
        error={Boolean(errors.pin)}
        helperText={errors.pin ? 'Поле не заполнено' : ' '}
        onChange={(event) => setPinCode(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') submit();
        }}
        InputProps={{
          endAdornment: (
            <InputAdornment position="end">
              <IconButton
                edge="end"
                aria-label={showKey ? 'Скрыть ключ' : 'Показать ключ'}
                onClick={() => setShowKey((value) => !value)}
              >
                {showKey ? <EyeOffIcon /> : <EyeIcon />}
              </IconButton>
            </InputAdornment>
          ),
        }}
      />

      <Box sx={{ height: 40 }} />

      <Button
        variant="contained"
        fullWidth
        onClick={submit}
        disabled={loading}
        sx={{ minHeight: 56 }}
      >
        {loading ? <CircularProgress size={22} color="inherit" /> : 'Войти'}
      </Button>

      <Box sx={{ height: 16 }} />

      <Link
        component="button"
        type="button"
        underline="none"
        onClick={() => setShowUrl((value) => !value)}
        sx={{
          alignSelf: 'center',
          color: colors.blue40,
          fontSize: 14,
          cursor: 'pointer',
        }}
      >
        {showUrl ? 'Войти без URL сервера' : 'Указать URL сервера'}
      </Link>
    </Box>
  );
}
