import type { VFSPermissions } from '../types';

const DEFAULT_MODE = 'rwxr-xr-x';
const DEFAULT_DIR_MODE = 'rwxr-xr-x';
const DEFAULT_OWNER = 'usuario';
const DEFAULT_GROUP = 'usuarios';
const ROOT_OWNER = 'root';
const ROOT_GROUP = 'root';

const MODE_BY_TYPE: Record<string, string> = {
  d: DEFAULT_DIR_MODE,
  '-': DEFAULT_MODE,
  l: 'rwxrwxrwx',
  b: 'rw-rw----',
  c: 'crw-rw-rw-'.slice(1),
  p: 'rw-r--r--',
  s: 'rwxr-xr-x',
};

export function defaultPerms(type: string, isRoot = false): VFSPermissions {
  return {
    owner: isRoot ? ROOT_OWNER : DEFAULT_OWNER,
    group: isRoot ? ROOT_GROUP : DEFAULT_GROUP,
    mode: MODE_BY_TYPE[type] ?? DEFAULT_MODE,
  };
}

export function parseMode(mode: string): string {
  if (/^\d{3}$/.test(mode)) {
    const digits = mode.split('').map(Number);
    const rwx = digits.map(d => {
      const r = d & 4 ? 'r' : '-';
      const w = d & 2 ? 'w' : '-';
      const x = d & 1 ? 'x' : '-';
      return r + w + x;
    });
    return rwx.join('');
  }
  return mode;
}

export function modeToOctal(mode: string): number {
  let octal = 0;
  for (let i = 0; i < 3; i++) {
    const triad = mode.slice(i * 3, i * 3 + 3);
    let val = 0;
    if (triad[0] !== '-') val += 4;
    if (triad[1] !== '-') val += 2;
    if (triad[2] !== '-' && triad[2] !== 'S' && triad[2] !== 'T') val += 1;
    octal = octal * 8 + val;
  }
  return octal;
}

export function octalToMode(octal: number): string {
  const digits = octal.toString(8).padStart(3, '0').slice(-3);
  return parseMode(digits);
}

export function formatModeLine(type: string, mode: string): string {
  const chars = mode.split('');
  if (mode[2] === 's') chars[2] = 'x';
  if (mode[2] === 'S') chars[2] = '-';
  if (mode[5] === 's') chars[5] = 'x';
  if (mode[5] === 'S') chars[5] = '-';
  if (mode[8] === 't') chars[8] = 'x';
  if (mode[8] === 'T') chars[8] = '-';
  return type + chars.join('');
}

export function applyUmask(baseMode: number, umask: string): string {
  const umaskNum = parseInt(umask, 8) || 0;
  const result = baseMode & (~umaskNum & 0o777);
  return octalToMode(result);
}

export interface AccessCtx {
  user: string;
  /** gid primario o efectivo (nombre). */
  group: string;
  /** Nombres de grupos a los que pertenece el usuario (incluye primario/efectivo). */
  groups: string[];
}

function triadFor(perms: VFSPermissions, ctx: AccessCtx): string {
  const m = perms.mode;
  if (ctx.user === 'root') return m.slice(0, 3); // root usa bits de owner para decidir exec
  if (perms.owner === ctx.user) return m.slice(0, 3);
  const inGroup = perms.group === ctx.group || ctx.groups.includes(perms.group);
  if (inGroup) return m.slice(3, 6);
  return m.slice(6, 9);
}

export function canReadPerms(perms: VFSPermissions, ctx: AccessCtx): boolean {
  if (ctx.user === 'root') return true;
  const triad = triadFor(perms, ctx);
  return triad[0] === 'r';
}

export function canWritePerms(perms: VFSPermissions, ctx: AccessCtx): boolean {
  if (ctx.user === 'root') return true;
  const triad = triadFor(perms, ctx);
  return triad[1] === 'w';
}

export function canExecPerms(perms: VFSPermissions, ctx: AccessCtx): boolean {
  const triad = triadFor(perms, ctx);
  if (ctx.user === 'root') {
    // root puede ejecutar si cualquier clase tiene bit de ejecucion
    const m = perms.mode;
    return /[xst]/.test(m);
  }
  return triad[2] === 'x' || triad[2] === 's' || triad[2] === 't' || triad[2] === 'S' || triad[2] === 'T';
}

/** Compat: owner-vs-other (sin grupos). Usado por tests/legacy; preferir *Perms. */
export function canRead(perms: VFSPermissions, user: string): boolean {
  return canReadPerms(perms, { user, group: '', groups: [] });
}

export function canWrite(perms: VFSPermissions, user: string): boolean {
  return canWritePerms(perms, { user, group: '', groups: [] });
}

export function canExecute(perms: VFSPermissions, user: string): boolean {
  return canExecPerms(perms, { user, group: '', groups: [] });
}
