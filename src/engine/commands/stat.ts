import type { CommandHandler, VFSNode } from '../../types';
import { useTerminalStore, type StoreType } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';
import { pathErrorKind, PATH_ERROR_MESSAGES } from '../path-error';

const TYPE_NAMES: Record<string, string> = {
  d: 'directorio',
  '-': 'archivo regular',
  l: 'enlace simbólico',
  b: 'archivo especial de bloque',
  c: 'archivo especial de carácter',
  p: 'tubería FIFO (named pipe)',
  s: 'socket',
};

function sizeOf(node: VFSNode): number {
  if (node.type === 'd') return 4096;
  if (node.type === 'l') return node.linkTarget?.length ?? 0;
  return node.content?.length ?? 0;
}

/** 'rw-r--r--' -> '644' */
function rwxToOctal(mode: string): string {
  let out = '';
  for (let i = 0; i < 9; i += 3) {
    const t = mode.slice(i, i + 3);
    out += String((t[0] === 'r' ? 4 : 0) + (t[1] === 'w' ? 2 : 0) + (t[2] === 'x' ? 1 : 0));
  }
  return out.padStart(3, '0');
}

function formatTs(ts: number | undefined, withNanos: boolean): string {
  if (ts === undefined) return '-';
  const d = new Date(ts);
  const p = (n: number, w = 2) => String(n).padStart(w, '0');
  const base = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  return withNanos ? `${base}.000000000 +0000` : base;
}

/** uid/gid por nombre leyendo /etc/passwd y /etc/group (fallback: root 0, usuario(s) 1000). */
function idMaps(store: StoreType): { uids: Map<string, number>; gids: Map<string, number> } {
  const uids = new Map<string, number>([['root', 0], ['usuario', 1000]]);
  const gids = new Map<string, number>([['root', 0], ['usuarios', 1000], ['usuario', 1000]]);
  const passwd = store.readFile('/etc/passwd');
  if (passwd) {
    for (const line of passwd.split('\n')) {
      const f = line.split(':');
      if (f.length >= 4 && f[0] && !Number.isNaN(Number(f[2]))) {
        uids.set(f[0], Number(f[2]));
        if (!Number.isNaN(Number(f[3]))) gids.set(f[0], Number(f[3]));
      }
    }
  }
  const group = store.readFile('/etc/group');
  if (group) {
    for (const line of group.split('\n')) {
      const f = line.split(':');
      if (f.length >= 3 && f[0] && !Number.isNaN(Number(f[2]))) gids.set(f[0], Number(f[2]));
    }
  }
  return { uids, gids };
}

export const statCmd: CommandHandler = {
  name: 'stat',
  execute: (args, flags) => {
    const store = useTerminalStore.getState();
    const follow = flags.includes('-L') || flags.includes('--dereference');
    const formatFlag = flags.includes('-c') || flags.includes('--format');
    const rest = [...args];
    let format: string | null = null;
    if (formatFlag) {
      format = rest.shift() ?? '';
      if (format === '' && args.length === 0) {
        return { stdout: '', stderr: 'stat: falta el formato', exitCode: 1 };
      }
    }
    if (rest.length === 0) {
      return { stdout: '', stderr: 'stat: faltan operandos', exitCode: 1 };
    }

    const { uids, gids } = idMaps(store);
    const out: string[] = [];
    const errs: string[] = [];

    for (const arg of rest) {
      const resolved = resolvePath(store.cwd, arg);
      const shown = follow ? store.getNodeResolved(resolved) : store.getNode(resolved);
      const node = shown ?? null;
      if (!node) {
        const kind = pathErrorKind(store, resolved, arg) ?? 'ENOENT';
        errs.push(`stat: no se puede statx '${arg}': ${PATH_ERROR_MESSAGES[kind]}`);
        continue;
      }
      const size = sizeOf(node);
      const blocks = Math.ceil(size / 512);
      const links = node.type === 'd'
        ? 2 + Object.values(node.children ?? {}).filter((c) => c.type === 'd').length
        : 1;
      const uid = uids.get(node.permissions.owner) ?? 1000;
      const gid = gids.get(node.permissions.group) ?? 1000;

      if (format !== null) {
        const specs: Record<string, string> = {
          n: arg,
          s: String(size),
          F: TYPE_NAMES[node.type] ?? node.type,
          a: rwxToOctal(node.permissions.mode),
          A: `${node.type}${node.permissions.mode}`,
          U: node.permissions.owner,
          G: node.permissions.group,
          i: String(node.inode),
          h: String(links),
          b: String(blocks),
          x: formatTs(node.atime ?? node.mtime, false),
          y: formatTs(node.mtime, false),
          z: formatTs(node.ctime ?? node.mtime, false),
          u: String(uid),
          g: String(gid),
        };
        out.push(format.replace(/%([a-zA-Z])/g, (m, c: string) => specs[c] ?? m));
        continue;
      }

      const label = node.type === 'l' && node.linkTarget ? `${arg} -> ${node.linkTarget}` : arg;
      out.push(
        `  Archivo: ${label}`,
        `  Tamaño: ${size}        Bloques: ${blocks}          Bloque E/S: 4096   dispositivo: 801h/2048d`,
        `Inodo: ${node.inode}        Enlaces: ${links}     dispositivo: 801h/2048d`,
        `Acceso: (0${rwxToOctal(node.permissions.mode)}/${node.type}${node.permissions.mode})  Uid: (${String(uid).padStart(4, ' ')}/ ${node.permissions.owner})   Gid: (${String(gid).padStart(4, ' ')}/ ${node.permissions.group})`,
        `Acceso: ${formatTs(node.atime ?? node.mtime, true)}`,
        `Modificación: ${formatTs(node.mtime, true)}`,
        `Cambio: ${formatTs(node.ctime ?? node.mtime, true)}`,
        'Nacimiento: -',
      );
    }

    return {
      stdout: out.join('\n') + (out.length ? '\n' : ''),
      stderr: errs.join('\n'),
      exitCode: errs.length > 0 ? 1 : 0,
    };
  },
};
