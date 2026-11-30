import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import { b64urlEncode } from '../../shared/command.js';
import { resolveLogType } from '../../shared/systemLog.js';
import { ApiError, fetchCurrentShipment, fetchDeviceById, login } from './api';
import AppSnackbar from './components/AppSnackbar';
import CommandDialog from './components/CommandDialog';
import ConfirmDialog from './components/ConfirmDialog';
import HandoffDialog from './components/HandoffDialog';
import LoginScreen, { type LoginValues } from './components/LoginScreen';
import ShipmentScreen from './components/ShipmentScreen';
import { clearSession, loadSession, saveSession, type Session } from './config';
import { availableCommands, commandIdFor, mapShipment } from './data/shipment';
import { ErrorIcon } from './icons';
import { colors } from './palette';
import { haptic, initTelegram, openExternal, telegramDeviceName } from './telegram';
import type {
  CommandKind,
  CommandTarget,
  DeviceDetails,
  DeviceType,
  HandoffState,
  Shipment,
  ShipmentDevice,
  SnackbarState,
} from './types';

type Phase = 'idle' | 'loading' | 'ready' | 'error';

export default function App() {
  const [session, setSession] = useState<Session | null>(() => loadSession());
  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState('');
  const [shipment, setShipment] = useState<Shipment | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);
  const [busyDeviceId, setBusyDeviceId] = useState<string | null>(null);
  const [commandTarget, setCommandTarget] = useState<CommandTarget | null>(null);
  const [handoff, setHandoff] = useState<HandoffState | null>(null);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [snack, setSnack] = useState<SnackbarState | null>(null);

  useEffect(() => {
    initTelegram();

    const stored = loadSession();
    if (stored) {
      setSession(stored);
      void loadShipment(stored);
    }
  }, []);

  function notify(kind: SnackbarState['kind'], message: string) {
    setSnack({ kind, message });
  }

  async function loadShipment(current: Session) {
    setPhase('loading');
    setError('');

    try {
      const dto = await fetchCurrentShipment(current.apiBase, current.token);
      setShipment(mapShipment(dto));
      setPhase('ready');
    } catch (loadError) {
      if (loadError instanceof ApiError && loadError.status === 401) {
        clearSession();
        setSession(null);
        setShipment(null);
        setPhase('idle');
        notify('error', 'Сессия истекла, войдите заново');
        return;
      }

      setShipment(null);
      setError(messageOf(loadError));
      setPhase('error');
    }
  }

  async function handleLogin(values: LoginValues) {
    if (loginLoading) return;

    setLoginLoading(true);

    try {
      const token = await login({
        apiBase: values.apiBase,
        vehicleNumber: values.vehicleNumber,
        pinCode: values.pinCode,
        deviceName: telegramDeviceName(),
      });

      const next: Session = {
        token,
        userId: values.vehicleNumber,
        apiBase: values.apiBase,
      };

      saveSession(next);
      setSession(next);
      setShipment(null);
      setPhase('loading');
      await loadShipment(next);
    } catch (loginError) {
      notify('error', messageOf(loginError));
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleUnlock(device: ShipmentDevice) {
    if (!session || !shipment || busyDeviceId) return;

    if (device.type === 'PN_01') {
      notify('error', 'PN_01 поддерживается только по NFC');
      haptic('error');
      return;
    }

    setBusyDeviceId(device.id);

    try {
      const details = await fetchDeviceById(session.apiBase, session.token, device.id);
      const type = (details.type || device.type) as DeviceType;

      if (type === 'PN_01') {
        throw new Error('PN_01 поддерживается только по NFC');
      }

      const options = availableCommands(type, shipment.status);
      if (options.length === 0) {
        throw new Error('Текущий статус грузоперевозки не позволяет выполнять команды');
      }

      setCommandTarget({
        device: { ...device, type },
        details: { ...details, type },
        options,
      });
    } catch (unlockError) {
      if (unlockError instanceof ApiError && unlockError.status === 401) {
        clearSession();
        setSession(null);
        setShipment(null);
        setPhase('idle');
        notify('error', 'Сессия истекла, войдите заново');
        return;
      }

      notify('error', messageOf(unlockError));
      haptic('error');
    } finally {
      setBusyDeviceId(null);
    }
  }

  function handleCommandNext(kind: CommandKind) {
    if (!commandTarget) return;

    const { device, details } = commandTarget;
    setCommandTarget(null);
    sendCommand(device, details, kind);
  }

  function sendCommand(device: ShipmentDevice, details: DeviceDetails, kind: CommandKind) {
    if (!session || !shipment) return;

    if (kind === 'OPEN' && !details.password) {
      notify('error', 'Сервер не вернул пароль для ЭПУ');
      haptic('error');
      return;
    }

    const type = details.type;
    const commandId = commandIdFor(type, details);
    const shipmentId = details.activeShipmentId ?? shipment.id;
    const logType = resolveLogType(kind, shipmentId);

    const payload = {
      type,
      // DeviceDto.id — он же имя устройства в BLE и ID в команде.
      // MAC и отсканированное значение не используются.
      commandId,
      // Пароль нужен только для открытия; в URL ему не место при WAKE_UP.
      password: kind === 'OPEN' ? details.password || '' : '',
      userId: session.userId,
      command: kind,
      log: {
        type: logType,
        deviceId: details.id,
        shipmentId,
        apiBase: session.apiBase,
        token: session.token,
      },
    };

    const bleUrl = new URL('../ble/', window.location.href);
    bleUrl.searchParams.set('p', b64urlEncode(JSON.stringify(payload)));

    const goUrl = new URL('../go/', window.location.href);
    goUrl.searchParams.set('u', bleUrl.toString());

    setHandoff({
      deviceId: device.id,
      bleUrl: bleUrl.toString(),
      goUrl: goUrl.toString(),
    });

    haptic('success');
    openExternal(goUrl.toString());
  }

  function handleLogout() {
    clearSession();
    setSession(null);
    setShipment(null);
    setCommandTarget(null);
    setHandoff(null);
    setPhase('idle');
    setLogoutOpen(false);
    notify('success', 'Вы вышли из аккаунта');
  }

  async function copyText(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      notify('success', 'Скопировано');
      return;
    } catch {
      /* fallback ниже */
    }

    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand('copy');
      notify('success', 'Скопировано');
    } catch {
      notify('error', 'Не удалось скопировать');
    } finally {
      area.remove();
    }
  }

  let content;

  if (!session) {
    content = <LoginScreen loading={loginLoading} onSubmit={handleLogin} />;
  } else if (phase === 'error') {
    content = (
      <ErrorScreen
        message={error}
        onRetry={() => void loadShipment(session)}
        onLogout={() => setLogoutOpen(true)}
      />
    );
  } else if (shipment) {
    content = (
      <ShipmentScreen
        shipment={shipment}
        busyDeviceId={busyDeviceId}
        onUnlock={handleUnlock}
        onLogout={() => setLogoutOpen(true)}
      />
    );
  } else {
    content = <LoadingScreen />;
  }

  return (
    <>
      {content}

      {commandTarget && (
        <CommandDialog
          open
          deviceId={commandTarget.device.id}
          options={commandTarget.options}
          onClose={() => setCommandTarget(null)}
          onNext={handleCommandNext}
        />
      )}

      {handoff && (
        <HandoffDialog
          open
          deviceId={handoff.deviceId}
          bleUrl={handoff.bleUrl}
          goUrl={handoff.goUrl}
          onClose={() => setHandoff(null)}
          onCopy={copyText}
        />
      )}

      <ConfirmDialog
        open={logoutOpen}
        title="Выход"
        text="Выйти из аккаунта водителя?"
        onClose={() => setLogoutOpen(false)}
        onConfirm={handleLogout}
      />

      <AppSnackbar snack={snack} onClose={() => setSnack(null)} />
    </>
  );
}

function LoadingScreen() {
  return (
    <Box sx={{ minHeight: '100dvh', display: 'grid', placeItems: 'center' }}>
      <CircularProgress />
    </Box>
  );
}

function ErrorScreen({
  message,
  onRetry,
  onLogout,
}: {
  message: string;
  onRetry: () => void;
  onLogout: () => void;
}) {
  return (
    <Box
      sx={{
        minHeight: '100dvh',
        px: 3,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
      }}
    >
      <ErrorIcon sx={{ fontSize: 48, color: colors.red40 }} />
      <Typography variant="h6" sx={{ mt: 3, fontWeight: 500 }}>
        Не удалось загрузить данные
      </Typography>
      <Typography variant="body2" sx={{ mt: 1, color: colors.grey50 }}>
        {message}
      </Typography>
      <Box sx={{ height: 32 }} />
      <Button variant="contained" onClick={onRetry} sx={{ minWidth: 200 }}>
        Обновить
      </Button>
      <Button variant="text" onClick={onLogout} sx={{ mt: 1 }}>
        Выйти
      </Button>
    </Box>
  );
}

function messageOf(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'Произошла ошибка';
}
