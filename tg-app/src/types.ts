export type CommandKind = 'OPEN' | 'WAKE_UP';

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

export interface TransportUnit {
  registrationNumber: string;
  vehicleName: string;
  devices: string[];
  fastenings: string[];
}

export interface Shipment {
  id: number;
  status: ShipmentStatusKey;
  driverName: string;
  route: RoutePoint[];
  transport: TransportUnit[];
}

export type SnackbarKind = 'success' | 'error' | 'info';

export interface SnackbarState {
  kind: SnackbarKind;
  message: string;
}

export interface CommandTarget {
  deviceId: string;
  inShipment: boolean;
}

export interface SendTarget extends CommandTarget {
  kind: CommandKind;
}

export interface HandoffState {
  deviceId: string;
  bleUrl: string;
  goUrl: string;
}
