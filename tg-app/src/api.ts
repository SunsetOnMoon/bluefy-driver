/**
 * Клиент Stigma Driver API — те же endpoints и заголовки, что в Android-приложении:
 *   POST /driver-app/login
 *   GET  /driver-app/shipments/current
 *   GET  /driver-app/devices/find-by-id?id=…
 */

export type ApiDeviceType =
  | 'AGAT'
  | 'JOINTECH'
  | 'JOINTECH_709A'
  | 'PN_01'
  | 'TOPFLYTECH';

export interface ApiDevice {
  id: string;
  type: ApiDeviceType;
  mac: string | null;
  password: string | null;
  activeShipmentId: number | null;
  lastBattery: number | null;
}

export interface ApiTransportDevice {
  id: string;
  imei: string | null;
  type: ApiDeviceType;
  trackingOperator?: string;
}

export interface ApiTransport {
  id: string;
  registrationNumber: string;
  vehicleName: string | null;
  typeCode?: string;
  devices: ApiTransportDevice[];
  fastenings: Array<{ id: string }>;
}

export interface ApiStorage {
  id: number;
  code: string;
  name: string | null;
}

export interface ApiShipment {
  id: number;
  driverFirstName: string | null;
  driverLastName: string | null;
  driverMiddleName: string | null;
  status: string;
  startStorage: ApiStorage | null;
  destinationStorage: ApiStorage | null;
  guides?: unknown[];
  transportList: ApiTransport[];
}

const TIMEOUT_MS = 20000;
const COMMON_HEADERS = { 'Mobile-Application-Name': 'STIGMA_DRIVER' };

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

function trimBase(baseUrl: string): string {
  return String(baseUrl || '').replace(/\/+$/, '');
}

async function toApiError(response: Response): Promise<ApiError> {
  let code: string | undefined;
  let message = '';

  try {
    const body = (await response.json()) as {
      code?: string;
      message?: string;
      details?: { errors?: Array<{ code?: string; message?: string }> };
    };
    code = body.details?.errors?.[0]?.code ?? body.code;
    message = body.details?.errors?.[0]?.message ?? body.message ?? '';
  } catch {
    /* тело не JSON */
  }

  if (code?.toUpperCase() === 'TOKEN_NOT_VALID') {
    message = 'Неверный номер транспортного средства или ключ';
  }

  if (!message) {
    if (response.status === 401) message = 'Требуется авторизация';
    else if (response.status === 403) message = 'Нет доступа';
    else if (response.status >= 500) message = 'Ошибка сервера';
    else message = `Ошибка ${response.status}`;
  }

  return new ApiError(message, response.status, code);
}

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(url, { ...init, signal: controller.signal });

    if (!response.ok) throw await toApiError(response);
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError('Сервер не отвечает', 0);
    }
    throw new ApiError('Нет связи с сервером', 0);
  } finally {
    clearTimeout(timer);
  }
}

function authHeaders(token: string): Record<string, string> {
  return {
    ...COMMON_HEADERS,
    Authorization: token,
  };
}

export async function login(params: {
  apiBase: string;
  vehicleNumber: string;
  pinCode: string;
  deviceName: string;
}): Promise<string> {
  const data = await request<{ token?: string; type?: string }>(
    `${trimBase(params.apiBase)}/driver-app/login`,
    {
      method: 'POST',
      headers: {
        ...COMMON_HEADERS,
        'Content-Type': 'application/json',
        DeviceName: params.deviceName,
      },
      body: JSON.stringify({
        vehicleNumber: params.vehicleNumber,
        pinCode: params.pinCode,
      }),
    }
  );

  if (!data || !data.token || !data.type) {
    throw new ApiError('Сервер вернул некорректный ответ', 0);
  }

  // UserMapper: Authorization = "<type> <token>".
  return `${data.type} ${data.token}`;
}

export function fetchCurrentShipment(
  apiBase: string,
  token: string
): Promise<ApiShipment> {
  return request<ApiShipment>(
    `${trimBase(apiBase)}/driver-app/shipments/current`,
    { headers: authHeaders(token) }
  );
}

export function fetchDeviceById(
  apiBase: string,
  token: string,
  id: string
): Promise<ApiDevice> {
  const url = new URL(`${trimBase(apiBase)}/driver-app/devices/find-by-id`);
  url.searchParams.set('id', id);

  return request<ApiDevice>(url.toString(), { headers: authHeaders(token) });
}
