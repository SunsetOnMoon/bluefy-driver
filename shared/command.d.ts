export const DEVICE_SERVICE_UUID: string;
export const DEVICE_WRITE_UUID: string;
export const DEVICE_NOTIFY_UUID: string;

export const COMMAND_FIELDS: {
  readonly gateway: string;
  readonly channel: string;
  readonly action: string;
  readonly mode: string;
  readonly sequence: string;
};

export function buildCommand(args: { id: string; password: string }): string;
export function isValidId(id: string): boolean;
export function isValidPassword(password: string): boolean;
export function maskCommand(command: string): string;
export function extractDeviceId(input: string | null): string | null;
export function b64urlEncode(text: string): string;
export function b64urlDecode(text: string): string;
