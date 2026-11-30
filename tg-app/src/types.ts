import type { ApiDevice } from './api';

export type CommandKind = 'OPEN' | 'WAKE_UP';

export type DeviceType =
  | 'AGAT'
  | 'JOINTECH'
  | 'JOINTECH_709A'
  | 'PN_01'
  | 'TOPFLYTECH';

export type ShipmentStatusKey =
  | 'DOCUMENTS_PREPARATION'
  | 'SEAL_ACTIVATED'
  | 'IN_WAY'
  | 'ARCHIVED'
  | 'CANCELLED';

export type RouteLetter = 'A' | 'B' | 'INTER';

export interface RoutePoint {
  code: string;
  name: string;
  letter: RouteLetter;
}

export interface ShipmentDevice {
  id: string;
  type: DeviceType;
  imei: string | null;
}

export interface TransportUnit {
  registrationNumber: string;
  vehicleName: string;
  devices: ShipmentDevice[];
  fastenings: string[];
}

export interface Shipment {
  id: number;
  status: ShipmentStatusKey;
  driverName: string;
  route: RoutePoint[];
  transport: TransportUnit[];
}

export interface DeviceDetails extends ApiDevice {
  type: DeviceType;
}

export interface CommandTarget {
  device: ShipmentDevice;
  details: DeviceDetails;
  options: CommandKind[];
}

export interface HandoffState {
  deviceId: string;
  bleUrl: string;
  goUrl: string;
}

export type SnackbarKind = 'success' | 'error' | 'info';

export interface SnackbarState {
  kind: SnackbarKind;
  message: string;
}
