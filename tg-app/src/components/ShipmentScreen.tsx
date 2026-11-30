import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import {
  AvatarIcon,
  FasteningIcon,
  IdIcon,
  LockIcon,
  LogoutIcon,
  QrIcon,
  RoutePinIcon,
  TruckIcon,
  UnlockIcon,
} from '../icons';
import { colors } from '../palette';
import { STATUS_META, shipment } from '../data/shipment';
import type { TransportUnit } from '../types';
import StatusPill from './StatusPill';

interface ShipmentScreenProps {
  onUnlock: (deviceId: string) => void;
  onScan: () => void;
  onLogout: () => void;
}

/** Повторяет ShipmentDetailScreen.kt: заголовок, перевозка, маршрут, транспорт, ЭПУ. */
export default function ShipmentScreen({
  onUnlock,
  onScan,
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

      <Box sx={{ height: 16 }} />

      <Typography variant="body2" sx={{ color: colors.grey50, pl: 4 }}>
        Маршрут
      </Typography>
      <Box sx={{ height: 8 }} />
      {shipment.route.map((point) => (
        <Box key={point.code} sx={{ display: 'flex', alignItems: 'center', mb: 0.5 }}>
          <RoutePinIcon letter={point.letter} sx={{ color: colors.grey35 }} />
          <Typography variant="body2" sx={{ ml: 1 }}>
            {point.code ? `${point.code} · ${point.name}` : '—'}
          </Typography>
        </Box>
      ))}

      <Box sx={{ height: 16 }} />

      {shipment.transport.map((unit) => (
        <TransportCard
          key={`${unit.registrationNumber}-${unit.vehicleName}`}
          unit={unit}
          onUnlock={onUnlock}
        />
      ))}

      <Button
        variant="outlined"
        fullWidth
        startIcon={<QrIcon />}
        onClick={onScan}
        sx={{ mt: 2 }}
      >
        Сканировать QR ЭПУ
      </Button>

      <Typography
        variant="caption"
        sx={{ display: 'block', mt: 2, textAlign: 'center', color: colors.grey50 }}
      >
        Stigma Driver · Telegram Mini App · Bluefy
      </Typography>
    </Box>
  );
}

function TransportCard({
  unit,
  onUnlock,
}: {
  unit: TransportUnit;
  onUnlock: (deviceId: string) => void;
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
          {unit.registrationNumber} • {unit.vehicleName}
        </Typography>
      </Box>

      <Box sx={{ height: 8 }} />

      {unit.devices.map((deviceId) => (
        <Paper
          key={deviceId}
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
            {deviceId}
          </Typography>
          <IconButton
            aria-label={`Открыть ${deviceId}`}
            onClick={() => onUnlock(deviceId)}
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
            }}
          >
            <UnlockIcon fontSize="small" />
          </IconButton>
        </Paper>
      ))}

      {unit.fastenings.length > 0 ? (
        unit.fastenings.map((fastening) => (
          <Box key={fastening} sx={{ display: 'flex', alignItems: 'center', mt: 1 }}>
            <FasteningIcon sx={{ color: colors.grey35 }} />
            <Typography variant="body1" sx={{ ml: 1 }}>
              {fastening}
            </Typography>
          </Box>
        ))
      ) : (
        <Box sx={{ display: 'flex', alignItems: 'center', mt: 1 }}>
          <FasteningIcon sx={{ color: colors.grey35 }} />
          <Typography variant="body1" sx={{ ml: 1 }}>
            Не установлены
          </Typography>
        </Box>
      )}
    </Card>
  );
}
