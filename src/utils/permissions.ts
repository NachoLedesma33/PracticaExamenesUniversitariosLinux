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
  const triples = [mode.slice(0, 3), mode.slice(3, 6), mode.slice(6, 9)];
  return triples.reduce((acc, t) => {
    const v = (t.includes('r') ? 4 : 0) + (t.includes('w') ? 2 : 0) + (t.includes('x') || t.includes('s') || t.includes('t') ? 1 : 0);
    return (acc << 3) | v;
  }, 0);
}

export function octalToMode(n: number): string {
  return [n >> 6 & 7, n >> 3 & 7, n & 7].map(d => {
    return (d & 4 ? 'r' : '-') + (d & 2 ? 'w' : '-') + (d & 1 ? 'x' : '-');
  }).join('');
}

/** Modo resultante de crear un archivo/dir con `base` (0o666/0o777) y la umask dada. */
export function applyUmask(base: number, umask: string): string {
  const mask = parseInt(umask.replace(/^0+/, '') || '0', 8);
  const valid = Number.isFinite(mask) && mask >= 0 && mask <= 0o777 ? mask : 0o022;
  return octalToMode(base & ~valid);
}

export function formatModeLine(perms: VFSPermissions): string {
  return `${perms.mode} ${perms.owner} ${perms.group}`;
}

export function canRead(perms: VFSPermissions, user: string): boolean {
  if (user === perms.owner) return perms.mode[0] === 'r';
  return perms.mode[3] === 'r' || perms.mode[6] === 'r';
}

export function canWrite(perms: VFSPermissions, user: string): boolean {
  if (user === perms.owner) return perms.mode[1] === 'w';
  return perms.mode[4] === 'w' || perms.mode[7] === 'w';
}

export function canExecute(perms: VFSPermissions, user: string): boolean {
  // 's'/'S' (setuid/setgid) y 't'/'T' (sticky) ocupan el slot de ejecución.
  const exec = (c: string | undefined) => c === 'x' || c === 's' || c === 't';
  if (user === perms.owner) return exec(perms.mode[2]);
  return exec(perms.mode[5]) || exec(perms.mode[8]);
}
