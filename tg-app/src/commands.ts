import { buildCommand } from '../../shared/command.js';
import type { CommandKind } from './types';

/**
 * OPEN   → (ID,1,001,ELOCK,5,1,PASSWORD)  — CommandBuilder.getJointech709Command
 * WAKE_UP→ (ID,1,001,BASE,1)
 */
export function buildDeviceCommand(
  kind: CommandKind,
  id: string,
  password: string
): string {
  if (kind === 'OPEN') return buildCommand({ id, password });
  return `(${id},1,001,BASE,1)`;
}
