import { createTheme } from '@mui/material/styles';
import { colors } from './palette';

/** Тема 1:1 по мотивам StigmaDriverTheme + Type.kt (Material 3, светлая). */
export const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: colors.blue40, contrastText: colors.white },
    secondary: { main: colors.grey35 },
    error: { main: colors.red40 },
    info: { main: colors.info },
    success: { main: colors.green },
    background: { default: colors.white, paper: colors.white },
    text: { primary: colors.black10, secondary: colors.grey50 },
    divider: colors.grey80,
  },
  shape: { borderRadius: 8 },
  typography: {
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, system-ui, sans-serif',
    h6: { fontSize: 20, lineHeight: '28px', fontWeight: 500, letterSpacing: 0 },
    subtitle1: { fontSize: 18, lineHeight: '24px', fontWeight: 500, letterSpacing: '0.15px' },
    body1: { fontSize: 16, lineHeight: '24px', letterSpacing: '0.5px' },
    body2: { fontSize: 14, lineHeight: '20px', letterSpacing: '0.25px' },
    caption: { fontSize: 12, lineHeight: '16px', letterSpacing: '0.4px' },
    button: {
      fontSize: 16,
      lineHeight: '24px',
      fontWeight: 500,
      letterSpacing: '0.5px',
      textTransform: 'none',
    },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: colors.white,
          backgroundImage: 'none',
        },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: 32,
          minHeight: 48,
          padding: '12px 24px',
          boxShadow: 'none',
        },
        containedPrimary: {
          backgroundColor: colors.blue40,
          '&:hover': { backgroundColor: '#1f467f' },
          '&.Mui-disabled': { backgroundColor: colors.grey90, color: colors.grey50 },
        },
        outlined: {
          backgroundColor: colors.grey95,
          borderColor: colors.blue90,
          color: colors.black10,
          '&:hover': {
            backgroundColor: colors.blue95,
            borderColor: colors.blue90,
          },
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          boxShadow:
            '0px 1px 2px rgba(0, 0, 0, 0.10), 0px 1px 3px rgba(0, 0, 0, 0.08)',
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 16,
          backgroundImage: 'none',
          margin: 16,
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          backgroundColor: colors.white,
          '& fieldset': { borderColor: colors.grey90 },
          '&:hover fieldset': { borderColor: colors.grey80 },
          '&.Mui-focused fieldset': { borderColor: colors.blue40, borderWidth: 1 },
          '&.Mui-error fieldset': { borderColor: colors.red40 },
        },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: {
          color: colors.grey35,
          '&.Mui-focused': { color: colors.grey35 },
          '&.Mui-error': { color: colors.red40 },
        },
      },
    },
    MuiRadio: {
      styleOverrides: {
        root: {
          color: colors.grey35,
          '&.Mui-checked': { color: colors.blue40 },
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: { color: colors.grey35 },
      },
    },
  },
});
