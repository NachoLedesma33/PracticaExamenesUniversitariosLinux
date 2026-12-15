import type { AccessCtx } from '../utils/permissions';
import { useTerminalStore } from '../store/useTerminalStore';
import { canReadPerms, canWritePerms, canExecPerms } from '../utils/permissions';
import type { VFSPermissions } from '../types';

export function accessCtx(): AccessCtx {
  const store = useTerminalStore.getState();
  const user = store.user;
  const group = (store as unknown as { effectiveGroup?: string }).effectiveGroup || 'usuarios';
  const groupFile = store.readFile('/etc/group') ?? '';
  const groups: string[] = [];
  for (const line of groupFile.split('\n')) {
    if (!line || line.startsWith('#')) continue;
    const parts = line.split(':');
    const name = parts[0];
    const members = (parts[3] ?? '').split(',').map(m => m.trim()).filter(Boolean);
    if (members.includes(user) || name === group) groups.push(name);
  }
  if (!groups.includes(group)) groups.push(group);
  return { user, group, groups };
}

export function canRead(perms: VFSPermissions): boolean {
  return canReadPerms(perms, accessCtx());
}
export function canWrite(perms: VFSPermissions): boolean {
  return canWritePerms(perms, accessCtx());
}
export function canExecute(perms: VFSPermissions): boolean {
  return canExecPerms(perms, accessCtx());
}
