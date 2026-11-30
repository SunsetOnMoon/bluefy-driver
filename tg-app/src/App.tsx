import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import { b64urlEncode, extractDeviceId, maskCommand } from '../../shared/command.js';
import { resolveLogType } from '../../shared/systemLog.js';
import AppSnackbar from './components/AppSnackbar';
import CommandDialog from './components/CommandDialog';
import ConfirmDialog from './components/ConfirmDialog';
import HandoffDialog from './components/HandoffDialog';
import QrScannerDialog from './components/QrScannerDialog';
import SendCommandDialog from './components/SendCommandDialog';
import ShipmentScreen from './components/ShipmentScreen';
import { buildDeviceCommand } from './commands';
import { API_BASE_URL, clearToken, getToken } from './config';
import { availableCommands, shipment, shipmentDeviceIds } from './data/shipment';
import { colors } from './palette';
import { haptic, initTelegram, openExternal, scanQrNative } from './telegram';
import type {
  CommandTarget,
  HandoffState,
  SendTarget,
  SnackbarState,
} from './types';

export default function App() {
  const [commandTarget, setCommandTarget] = useState<CommandTarget | null>(null);
  const [sendTarget, setSendTarget] = useState<SendTarget | null>(null);
  const [handoff, setHandoff] = useState<HandoffState | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [snack, setSnack] = useState<SnackbarState | null>(null);

  useEffect(() => {
    initTelegram();
  }, []);

  function notify(kind: SnackbarState['kind'], message: string) {
    setSnack({ kind, message });
  }

  function startUnlock(deviceId: string, inShipment: boolean) {
    const options = availableCommands(deviceId, inShipment ? shipment.status : null);
    if (options.length === 0) {
      notify('error', 'Текущий статус грузоперевозки не позволяет выполнять команды');
      haptic('error');
      return;
    }
    setCommandTarget({ deviceId, inShipment });
  }

  async function handleScan() {
    const pending = scanQrNative();
    if (!pending) {
      setQrOpen(true);
      return;
    }

    const text = await pending;
    if (text) applyScanned(text);
  }

  function applyScanned(text: string) {
    const deviceId = extractDeviceId(text);
    if (!deviceId) {
      notify('error', 'В QR-коде не найден ID ЭПУ');
      haptic('error');
      return;
    }
    setQrOpen(false);
    startUnlock(deviceId, shipmentDeviceIds.includes(deviceId));
  }

  function handleConfirmSend(password: string) {
    if (!sendTarget) return;

    const { deviceId, kind, inShipment } = sendTarget;
    const command = buildDeviceCommand(kind, deviceId, password);
    const logType = resolveLogType(kind, inShipment ? shipment.id : null);

    // Контекст для модуля логов на BLE-странице (контракт SystemLogWriteDto).
    const payload = {
      id: deviceId,
      cmd: command,
      log: {
        type: logType,
        shipmentId: inShipment ? shipment.id : null,
        apiBase: API_BASE_URL,
        token: getToken(),
      },
    };

    const bleUrl = new URL('../ble/', window.location.href);
    bleUrl.searchParams.set('p', b64urlEncode(JSON.stringify(payload)));

    const goUrl = new URL('../go/', window.location.href);
    goUrl.searchParams.set('u', bleUrl.toString());

    setSendTarget(null);
    setHandoff({
      deviceId,
      bleUrl: bleUrl.toString(),
      goUrl: goUrl.toString(),
    });

    console.info('[stigma driver] handoff', {
      deviceId,
      command: maskCommand(command),
      logType,
    });

    haptic('success');
    openExternal(goUrl.toString());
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

  function handleLogout() {
    clearToken();
    setLogoutOpen(false);
    notify('success', 'Сессия сброшена');
  }

  return (
    <Box sx={{ minHeight: '100dvh', bgcolor: colors.white }}>
      <ShipmentScreen
        onUnlock={(deviceId) => startUnlock(deviceId, shipmentDeviceIds.includes(deviceId))}
        onScan={handleScan}
        onLogout={() => setLogoutOpen(true)}
      />

      <CommandDialog
        open={Boolean(commandTarget)}
        deviceId={commandTarget?.deviceId ?? ''}
        options={
          commandTarget
            ? availableCommands(
                commandTarget.deviceId,
                commandTarget.inShipment ? shipment.status : null
              )
            : []
        }
        onClose={() => setCommandTarget(null)}
        onNext={(kind) => {
          if (!commandTarget) return;
          setSendTarget({ ...commandTarget, kind });
          setCommandTarget(null);
        }}
      />

      <SendCommandDialog
        open={Boolean(sendTarget)}
        deviceId={sendTarget?.deviceId ?? ''}
        kind={sendTarget?.kind ?? 'OPEN'}
        onClose={() => setSendTarget(null)}
        onConfirm={handleConfirmSend}
      />

      <HandoffDialog
        open={Boolean(handoff)}
        deviceId={handoff?.deviceId ?? ''}
        bleUrl={handoff?.bleUrl ?? ''}
        goUrl={handoff?.goUrl ?? ''}
        onClose={() => setHandoff(null)}
        onCopy={copyText}
      />

      <QrScannerDialog
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        onDetected={applyScanned}
      />

      <ConfirmDialog
        open={logoutOpen}
        title="Выход"
        text="Сбросить сессию водителя в Telegram Mini App?"
        onClose={() => setLogoutOpen(false)}
        onConfirm={handleLogout}
      />

      <AppSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  );
}
