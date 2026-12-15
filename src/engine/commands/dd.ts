import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath, dirname } from '../../utils';
import { canRead, canWrite } from '../access';
import { pathErrorKind, PATH_ERROR_MESSAGES } from '../path-error';

const SIZE_SUFFIXES: Record<string, number> = {
  c: 1, w: 2, b: 512,
  kB: 1000, KB: 1024, K: 1024, k: 1024, KiB: 1024,
  MB: 1024 * 1024, M: 1024 * 1024, MiB: 1024 * 1024,
  GB: 1024 * 1024 * 1024, G: 1024 * 1024 * 1024, GiB: 1024 * 1024 * 1024,
};

/** Parsea tamaños tipo dd: entero con sufijo opcional (bs=1024, bs=1k, count=3). */
function parseDdSize(raw: string): number | null {
  const m = raw.match(/^(\d+)([a-zA-Z]*)$/);
  if (!m) return null;
  const suffix = m[2];
  if (suffix && !(suffix in SIZE_SUFFIXES)) return null;
  return parseInt(m[1], 10) * (suffix ? SIZE_SUFFIXES[suffix] : 1);
}

function recordsLabel(bytes: number, bs: number): string {
  const full = bs > 0 ? Math.floor(bytes / bs) : bytes;
  const partial = bs > 0 && bytes % bs !== 0 ? 1 : 0;
  return `${full}+${partial}`;
}

export const dd: CommandHandler = {
  name: 'dd',
  execute: (args, _flags, stdin) => {
    void _flags;
    const store = useTerminalStore.getState();
    const opts: Record<string, string> = {};
    for (const a of args) {
      const eq = a.indexOf('=');
      if (eq <= 0) continue;
      opts[a.slice(0, eq)] = a.slice(eq + 1);
    }

    const bs = opts.bs !== undefined ? parseDdSize(opts.bs) : 512;
    if (bs === null || bs <= 0) {
      return { stdout: '', stderr: `dd: '${opts.bs ?? ''}': tamaño de bloque inválido`, exitCode: 1 };
    }
    const countParsed = opts.count !== undefined ? parseDdSize(opts.count) : undefined;
    if (countParsed === null) {
      return { stdout: '', stderr: `dd: '${opts.count}': número inválido`, exitCode: 1 };
    }
    const count: number | undefined = countParsed ?? undefined;
    const seek = opts.seek !== undefined ? parseDdSize(opts.seek) : 0;
    if (opts.seek !== undefined && seek === null) {
      return { stdout: '', stderr: `dd: '${opts.seek}': número inválido`, exitCode: 1 };
    }
    const skip = opts.skip !== undefined ? parseDdSize(opts.skip) : 0;
    if (opts.skip !== undefined && skip === null) {
      return { stdout: '', stderr: `dd: '${opts.skip}': número inválido`, exitCode: 1 };
    }

    const ifArg = opts.if;
    const ofArg = opts.of;

    // --- Origen: validar ANTES de tocar el destino (F7) ---
    let data: string;
    if (ifArg === undefined) {
      const content = stdin ?? '';
      data = content.slice((skip ?? 0) * bs, count !== undefined ? (skip ?? 0) * bs + count * bs : undefined);
    } else if (ifArg === '/dev/zero') {
      data = '\0'.repeat(count !== undefined ? count * bs : bs);
    } else if (ifArg === '/dev/null') {
      data = '';
    } else {
      const resolvedIf = resolvePath(store.cwd, ifArg);
      const node = store.getNodeResolved(resolvedIf);
      if (!node) {
        const kind = pathErrorKind(store, resolvedIf, ifArg) ?? 'ENOENT';
        return { stdout: '', stderr: `dd: ${ifArg}: ${PATH_ERROR_MESSAGES[kind]}`, exitCode: 1 };
      }
      if (node.type === 'd') {
        return { stdout: '', stderr: `dd: ${ifArg}: Es un directorio`, exitCode: 1 };
      }
      if (node.type === '-' && !canRead(node.permissions)) {
        return { stdout: '', stderr: `dd: ${ifArg}: Permission denied`, exitCode: 1 };
      }
      const content = store.readFile(resolvedIf) ?? '';
      const start = (skip ?? 0) * bs;
      data = content.slice(start, count !== undefined ? start + count * bs : undefined);
    }

    const stats = `${recordsLabel(data.length, bs)} registros leídos\n${recordsLabel(data.length, bs)} registros escritos\n${data.length} bytes copiados\n`;

    // --- Destino ---
    if (ofArg === undefined) {
      return { stdout: data + stats, stderr: '', exitCode: 0 };
    }
    if (ofArg === '/dev/null') {
      return { stdout: stats, stderr: '', exitCode: 0 };
    }
    const resolvedOf = resolvePath(store.cwd, ofArg);
    const existing = store.getNodeResolved(resolvedOf);
    if (existing?.type === 'd') {
      return { stdout: '', stderr: `dd: ${ofArg}: Es un directorio`, exitCode: 1 };
    }
    if (existing?.type === '-' && !canWrite(existing.permissions)) {
      return { stdout: '', stderr: `dd: ${ofArg}: Permission denied`, exitCode: 1 };
    }
    if (!existing) {
      if (store.getNode(resolvedOf)) {
        return { stdout: '', stderr: `dd: ${ofArg}: No existe el archivo o el directorio`, exitCode: 1 };
      }
      const parent = store.getNodeResolved(dirname(resolvedOf));
      if (!parent) {
        const kind = pathErrorKind(store, resolvedOf, ofArg) ?? 'ENOENT';
        return { stdout: '', stderr: `dd: ${ofArg}: ${PATH_ERROR_MESSAGES[kind]}`, exitCode: 1 };
      }
      if (parent.type !== 'd') {
        return { stdout: '', stderr: `dd: ${ofArg}: No es un directorio`, exitCode: 1 };
      }
      if (!canWrite(parent.permissions)) {
        return { stdout: '', stderr: `dd: ${ofArg}: Permission denied`, exitCode: 1 };
      }
    }

    let finalData = data;
    if ((seek ?? 0) > 0) {
      const seekBytes = (seek ?? 0) * bs;
      const prefix = existing?.type === '-'
        ? (existing.content ?? '').slice(0, seekBytes).padEnd(seekBytes, '\0')
        : '\0'.repeat(seekBytes);
      finalData = prefix + data;
    }
    if (!store.createFile(resolvedOf, finalData)) {
      return { stdout: '', stderr: `dd: ${ofArg}: Permission denied`, exitCode: 1 };
    }
    return { stdout: stats, stderr: '', exitCode: 0 };
  },
};
