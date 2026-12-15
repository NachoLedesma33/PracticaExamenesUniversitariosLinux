import type { CommandHandler, VFSNode } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';
import { canRead } from '../access';
import { pathErrorKind, PATH_ERROR_MESSAGES } from '../path-error';
import { ansiWrap, resolveColor } from '../../utils/ansi';

const ARCHIVE_RE = /\.(tar\.gz|tgz|tar|zip|gz|bz2|xz|zst|7z|rar)$/i;
const IMAGE_RE = /\.(png|jpe?g|gif|svg|webp|bmp)$/i;

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function formatTime(ts: number | undefined): string {
  const date = new Date(ts ?? Date.now());
  const now = Date.now();
  const diff = now - date.getTime();
  const HOUR = 3600000;
  if (diff > 6 * 30 * 24 * HOUR || diff < -6 * HOUR) {
    return `${MONTHS[date.getMonth()]} ${date.getDate().toString().padStart(2, ' ')}  ${date.getFullYear()}`;
  }
  return `${MONTHS[date.getMonth()]} ${date.getDate().toString().padStart(2, ' ')} ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
}

function sizeOf(node: VFSNode | null): number {
  if (!node) return 0;
  if (node.type === 'd') return 4096;
  if (node.type === 'l') return node.linkTarget?.length ?? 0;
  return node.content?.length ?? 0;
}

function indicator(node: VFSNode | null): string {
  if (!node) return '';
  switch (node.type) {
    case 'd': return '/';
    case 'l': return '@';
    case 'p': return '|';
    case 's': return '=';
    default: return '';
  }
}

export const ls: CommandHandler = {
  name: 'ls',
  aliases: ['ls'],
  execute: (args, flags, _stdin, ctx) => {
    void _stdin;
    const store = useTerminalStore.getState();
    // --color=auto (default en terminal): directorios azules, symlinks
    // cyan (rojos si cuelgan), ejecutables verdes, como el ls de GNU.
    const useColor = resolveColor(flags, ctx, true);
    const showAll = flags.includes('-a') || flags.includes('-A') || flags.includes('--all');
    const longFormat = flags.includes('-l');
    const showInode = flags.includes('-i');
    const reverse = flags.includes('-r') || flags.includes('--reverse');
    const sortByTime = flags.includes('-t');
    const sortBySize = flags.includes('-S');
    const recursive = flags.includes('-R') || flags.includes('--recursive');
    const dirOnly = flags.includes('-d') || flags.includes('--directory');
    const classify = flags.includes('-p') || flags.includes('-F') || flags.includes('--classify');

    const targets = args.length > 0 ? args : [store.cwd];
    const multiple = targets.length > 1;

    /** Envuelve el nombre con el color LS_COLORS que le toca a este nodo. */
    const paint = (node: VFSNode, name: string, fullPath?: string): string => {
      if (!useColor) return name;
      let codes: string | null = null;
      switch (node.type) {
        case 'd': codes = '01;34'; break;
        case 'l': codes = fullPath && store.getNodeResolved(fullPath) ? '01;36' : '01;31'; break;
        case 'p': codes = '01;33'; break;
        case 's': codes = '01;35'; break;
        case 'b': codes = '40;33'; break;
        case 'c': codes = '01;36'; break;
        default:
          if ([...node.permissions.mode].some((d) => '1357'.includes(d))) codes = '01;32';
          else if (ARCHIVE_RE.test(name)) codes = '01;31';
          else if (IMAGE_RE.test(name)) codes = '01;35';
      }
      return codes ? ansiWrap(name, codes) : name;
    };

    interface LongWidths { owner: number; group: number; size: number }
    const widthsOf = (nodes: (VFSNode | null)[]): LongWidths => ({
      owner: Math.max(1, ...nodes.map((n) => (n?.permissions.owner ?? 'usuario').length)),
      group: Math.max(1, ...nodes.map((n) => (n?.permissions.group ?? 'usuarios').length)),
      // Mínimo 5 como el ls clásico, pero crece si algún tamaño es mayor.
      size: Math.max(5, ...nodes.map((n) => String(sizeOf(n)).length)),
    });

    const formatLong = (node: VFSNode | null, name: string, w?: LongWidths, fullPath?: string): string => {
      const widths = w ?? widthsOf([node]);
      if (!node) return `-rw-r--r-- 1 ${'usuario'.padEnd(widths.owner)} ${'usuarios'.padEnd(widths.group)} ${'0'.padStart(widths.size)} ${formatTime(undefined)} ${name}`;
      const size = sizeOf(node);
      let line = `${node.type}${node.permissions.mode} 1 ${node.permissions.owner.padEnd(widths.owner)} ${node.permissions.group.padEnd(widths.group)} ${size.toString().padStart(widths.size)} ${formatTime(node.mtime)} ${paint(node, name, fullPath)}`;
      if (node.type === 'l' && node.linkTarget) line += ` -> ${node.linkTarget}`;
      else if (classify) line += indicator(node);
      return line;
    };

    const formatEntry = (node: VFSNode | null, name: string, w?: LongWidths, fullPath?: string): string => {
      if (!node) return name;
      if (longFormat) return formatLong(node, name, w, fullPath);
      return paint(node, name, fullPath) + (classify ? indicator(node) : '');
    };

    const listOneDir = (dirPath: string, argLabel: string): string => {
      const entries = store.listDir(dirPath);
      if (!entries) return '';
      let display = entries.filter((e) => showAll || !e.startsWith('.'));
      const childOf = (name: string) => store.getNode(`${dirPath}/${name}`);
      if (sortByTime) {
        display = [...display].sort((a, b) =>
          (childOf(b)?.mtime ?? 0) - (childOf(a)?.mtime ?? 0) ||
          (childOf(b)?.inode ?? 0) - (childOf(a)?.inode ?? 0) ||
          a.localeCompare(b));
      } else if (sortBySize) {
        display = [...display].sort((a, b) => sizeOf(childOf(b)) - sizeOf(childOf(a)) || a.localeCompare(b));
      } else {
        display = [...display].sort((a, b) => a.localeCompare(b));
      }
      if (reverse) display.reverse();

      let out = '';
      if (multiple) out += `${argLabel}:\n`;
      if (longFormat) {
        out += `total ${display.length}\n`;
      }
      // Ancho de la columna de i-nodos: el del mayor i-nodo listado (como ls real)
      const inodeWidth = display.reduce((w, n) => Math.max(w, String(childOf(n)?.inode ?? 0).length), 1);
      // Anchos de owner/group/tamaño del listado completo: todas las filas
      // comparten columnas aunque un archivo sea mucho más grande que otros.
      const longWidths = widthsOf(display.map((n) => childOf(n)));
      const lines = display.map((name) => {
        const child = childOf(name);
        if (showInode) {
          const ino = (child?.inode?.toString().padStart(inodeWidth) ?? '0'.padStart(inodeWidth));
          return longFormat ? `${ino} ${formatLong(child, name, longWidths, `${dirPath}/${name}`)}` : `${ino} ${formatEntry(child, name, longWidths, `${dirPath}/${name}`)}`;
        }
        return formatEntry(child, name, longWidths, `${dirPath}/${name}`);
      });
      out += lines.join('\n') + (lines.length ? '\n' : '');

      if (recursive) {
        for (const name of display) {
          const child = childOf(name);
          if (child?.type === 'd') {
            const fullPath = `${dirPath}/${name}`;
            out += `\n${fullPath}:\n`;
            out += listOneDir(fullPath, fullPath);
          }
        }
      }
      return out;
    };

    let output = '';
    let firstSection = true;
    const errors: string[] = [];
    let simulatedOutput: string | undefined;
    for (const arg of targets) {
      const resolved = resolvePath(store.cwd, arg);
      const node = store.getNode(resolved);
      if (!node) {
        const kind = pathErrorKind(store, resolved, arg) ?? 'ENOENT';
        const message = `ls: no se puede acceder a '${arg}': ${PATH_ERROR_MESSAGES[kind]}`;
        errors.push(message);
        if (kind === 'ENOENT' && !simulatedOutput) {
          simulatedOutput =
            `⚠ ${message}\n` +
            `Pero si existiera, la salida sería:\n` +
            `drwxr-xr-x 2 usuario usuarios  4096 jul 22 10:00 ${arg}/\n` +
            `-rw-r--r-- 1 usuario usuarios   128 jul 22 10:00 ${arg}/archivo1.txt\n` +
            `-rw-r--r-- 1 usuario usuarios   256 jul 22 10:00 ${arg}/archivo2.txt\n` +
            `\n💡 Tip: Creá el directorio primero: mkdir ${arg}`;
        }
        continue;
      }
      // Trailing slash sobre archivo (o sobre symlink colgante): ENOTDIR.
      const kind = pathErrorKind(store, resolved, arg);
      if (kind === 'ENOTDIR' || (kind !== null && arg.endsWith('/'))) {
        errors.push(`ls: no se puede acceder a '${arg}': ${PATH_ERROR_MESSAGES[kind]}`);
        continue;
      }
      const resolvedNode = store.getNodeResolved(resolved);
      if (dirOnly || resolvedNode?.type !== 'd') {
        const label = args.length > 0 ? arg : resolved;
        let line = formatEntry(node, label, undefined, resolved);
        if (showInode) line = `${node.inode.toString()} ${line}`;
        if (multiple && !firstSection) output += '\n';
        output += line + '\n';
        firstSection = false;
        continue;
      }
      if (!canRead(resolvedNode.permissions)) {
        errors.push(`ls: no se puede abrir el directorio '${arg}': Permission denied`);
        continue;
      }
      if (!firstSection) output += '\n';
      output += listOneDir(resolved, arg);
      firstSection = false;
    }

    return {
      stdout: output,
      stderr: errors.join('\n'),
      exitCode: errors.length > 0 ? 1 : 0,
      ...(simulatedOutput ? { simulatedOutput } : {}),
    };
  },
};
