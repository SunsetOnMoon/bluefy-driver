import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import {
  AvatarIcon,
  FasteningIcon,
  IdIcon,
  LockIcon,
  LogoutIcon,
  RoutePinIcon,
  TruckIcon,
  UnlockIcon,
} from '../icons';
import { colors } from '../palette';
import { STATUS_META } from '../data/shipment';
import type { Shipment, ShipmentDevice, TransportUnit } from '../types';
import StatusPill from './StatusPill';

interface ShipmentScreenProps {
  shipment: Shipment;
  busyDeviceId: string | null;
  onUnlock: (device: ShipmentDevice) => void;
  onLogout: () => void;
}

/** ShipmentDetailScreen.kt: перевозка, маршрут, транспорт и ЭПУ. */
export default function ShipmentScreen({
  shipment,
  busyDeviceId,
  onUnlock,
  onLogout,
}: ShipmentScreenProps) {
  const status = STATUS_META[shipment.status];

  return (
    <Box sx={{ width: '100%', maxWidth: 560, mx: 'auto', px: 2, pt: 4, pb: 4 }}>
      <Box sx={{ display: 'flex', alignItems: 'center' }}>
        <Typography
          variant="h6"
          sx={{ flex: 1, fontWeight: 500, color: colors.black10 }}
        >
          Информация о грузоперевозке
        </Typography>
        <IconButton
          aria-label="Выйти"
          onClick={onLogout}
          sx={{ ml: 2, width: 44, height: 44 }}
        >
          <LogoutIcon />
        </IconButton>
      </Box>

      <Box sx={{ height: 32 }} />

      <Box sx={{ display: 'flex', alignItems: 'center' }}>
        <IdIcon sx={{ color: colors.grey35 }} />
        <Typography variant="subtitle1" sx={{ ml: 1, fontWeight: 500 }}>
          {shipment.id}
        </Typography>
        <Box sx={{ flex: 1 }} />
        <StatusPill label={status.name} color={status.color} />
      </Box>

      <Box sx={{ height: 16 }} />

      <Box sx={{ display: 'flex', alignItems: 'center' }}>
        <AvatarIcon sx={{ color: colors.grey35 }} />
        <Box sx={{ ml: 1 }}>
          <Typography variant="body2" sx={{ color: colors.grey50 }}>
            Водитель
          </Typography>
          <Typography variant="body1">{shipment.driverName}</Typography>
        </Box>
      </Box>

      {shipment.route.length > 0 && (
        <>
          <Box sx={{ height: 16 }} />
          <Typography variant="body2" sx={{ color: colors.grey50, pl: 4 }}>
            Маршрут
          </Typography>
          <Box sx={{ height: 8 }} />
          {shipment.route.map((point) => (
            <Box
              key={`${point.letter}-${point.code}`}
              sx={{ display: 'flex', alignItems: 'center', mb: 0.5 }}
            >
              <RoutePinIcon letter={point.letter} sx={{ color: colors.grey35 }} />
              <Typography variant="body2" sx={{ ml: 1 }}>
                {point.code ? `${point.code} · ${point.name}` : point.name || '—'}
              </Typography>
            </Box>
          ))}
        </>
      )}

      <Box sx={{ height: 16 }} />

      {shipment.transport.length > 0 ? (
        shipment.transport.map((unit) => (
          <TransportCard
            key={`${unit.registrationNumber}-${unit.vehicleName}`}
            unit={unit}
            busyDeviceId={busyDeviceId}
            onUnlock={onUnlock}
          />
        ))
      ) : (
        <Typography variant="body1" sx={{ color: colors.grey50 }}>
          Транспорт не назначен
        </Typography>
      )}
    </Box>
  );
}

function TransportCard({
  unit,
  busyDeviceId,
  onUnlock,
}: {
  unit: TransportUnit;
  busyDeviceId: string | null;
  onUnlock: (device: ShipmentDevice) => void;
}) {
  return (
    <Card
      sx={{
        bgcolor: colors.blue90,
        borderRadius: 1,
        p: '16px 8px',
        mb: 2,
        boxShadow:
          '0px 1px 2px rgba(0, 0, 0, 0.10), 0px 1px 3px rgba(0, 0, 0, 0.08)',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center' }}>
        <TruckIcon sx={{ color: colors.grey35 }} />
        <Typography variant="body1" sx={{ ml: 1, fontWeight: 500 }}>
          {unit.registrationNumber}
          {unit.vehicleName ? ` • ${unit.vehicleName}` : ''}
        </Typography>
      </Box>

      <Box sx={{ height: 8 }} />

      {unit.devices.length === 0 && (
        <DevicePlaceholder text="ЭПУ не установлены" icon="lock" />
      )}

      {unit.devices.map((device) => {
        const busy = busyDeviceId === device.id;

        return (
          <Paper
            key={device.id}
            elevation={0}
            sx={{
              display: 'flex',
              alignItems: 'center',
              bgcolor: 'rgba(255, 255, 255, 0.7)',
              borderRadius: 1,
              p: '4px',
              pr: '8px',
              mb: 1,
              '&:last-of-type': { mb: 0 },
            }}
          >
            <LockIcon sx={{ color: colors.grey35, ml: 0.5 }} />
            <Typography
              variant="body1"
              sx={{ ml: 1, flex: 1, minWidth: 0, wordBreak: 'break-all' }}
            >
              {device.id}
            </Typography>
            <IconButton
              aria-label={`Открыть ${device.id}`}
              disabled={Boolean(busyDeviceId)}
              onClick={() => onUnlock(device)}
              sx={{
                ml: 2,
                width: 44,
                height: 44,
                flex: '0 0 44px',
                bgcolor: colors.blue40,
                color: colors.white,
                boxShadow:
                  'inset -2px -4px 4px rgba(255,255,255,0.14), inset 2px 4px 4px rgba(255,255,255,0.14)',
                '&:hover': { bgcolor: '#1f467f' },
                '&.Mui-disabled': { bgcolor: colors.blue40, opacity: 0.6 },
              }}
            >
              {busy ? (
                <CircularProgress size={20} sx={{ color: colors.white }} />
              ) : (
                <UnlockIcon fontSize="small" />
              )}
            </IconButton>
          </Paper>
        );
      })}

      {unit.fastenings.length > 0 ? (
        unit.fastenings.map((fastening) => (
          <Box
            key={fastening}
            sx={{ display: 'flex', alignItems: 'center', mt: 1 }}
          >
            <FasteningIcon sx={{ color: colors.grey35 }} />
            <Typography variant="body1" sx={{ ml: 1 }}>
              {fastening}
            </Typography>
          </Box>
        ))
      ) : (
        <DevicePlaceholder text="Не установлены" icon="fastening" />
      )}
    </Card>
  );
}

function DevicePlaceholder({
  text,
  icon,
}: {
  text: string;
  icon: 'lock' | 'fastening';
}) {
  const Icon = icon === 'lock' ? LockIcon : FasteningIcon;

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', mt: 1 }}>
      <Icon sx={{ color: colors.grey35 }} />
      <Typography variant="body1" sx={{ ml: 1 }}>
        {text}
      </Typography>
    </Box>
  );
}
