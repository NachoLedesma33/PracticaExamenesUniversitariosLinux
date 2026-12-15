import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath, dirname } from '../../utils';
import { canRead, canWrite } from '../access';
import { pathErrorKind, PATH_ERROR_MESSAGES } from '../path-error';

function suffix(n: number, len: number): string {
  let s = '';
  let x = n;
  for (let i = 0; i < len; i++) {
    s = String.fromCharCode(97 + (x % 26)) + s;
    x = Math.floor(x / 26) - (x % 26 === 25 ? 1 : 0);
    if (x < 0) x = 0;
  }
  return s;
}

function parseSize(raw: string): number {
  const m = raw.match(/^(\d+)([KMG])?$/i);
  if (!m) return 1000;
  let n = parseInt(m[1], 10);
  const u = (m[2] ?? '').toUpperCase();
  if (u === 'K') n *= 1024;
  else if (u === 'M') n *= 1024 * 1024;
  else if (u === 'G') n *= 1024 * 1024 * 1024;
  return Math.max(1, n);
}

export const split: CommandHandler = {
  name: 'split',
  execute: (args, flags, stdin) => {
    const store = useTerminalStore.getState();
    const numeric = flags.includes('-n');
    void numeric;

    let mode: 'lines' | 'bytes' = 'lines';
    let size = 1000;
    let suffixLen = 2;

    const flagVal = (prefix: string): string | undefined => {
      const idx = flags.findIndex((f) => f === prefix || f.startsWith(prefix));
      if (idx < 0) return undefined;
      const f = flags[idx];
      if (f.length > prefix.length) return f.slice(prefix.length);
      return undefined;
    };

    const lInline = flagVal('-l');
    const bInline = flagVal('-b');
    const cInline = flagVal('-C');
    const aInline = flagVal('-a');

    // valores separados quedan en args al principio (el parser los deja como operands)
    let prefix: string | undefined;

    const positional = [...args];
    const takeNum = (inline: string | undefined, def: number): number => {
      if (inline !== undefined && /^\d+[KMG]?$/i.test(inline)) return parseSize(inline);
      if (positional.length > 0 && /^\d+[KMG]?$/i.test(positional[0])) {
        // solo si hay flag -l/-b/-C presente
        if (flags.includes('-l') || flags.includes('-b') || flags.includes('-C')) {
          return parseSize(positional.shift()!);
        }
      }
      return def;
    };

    if (flags.includes('-l')) { mode = 'lines'; size = takeNum(lInline, 1000); if (lInline !== undefined) size = parseSize(lInline); }
    if (flags.includes('-b')) { mode = 'bytes'; size = takeNum(bInline, 1000); if (bInline !== undefined) size = parseSize(bInline); }
    if (flags.includes('-C')) { mode = 'lines'; size = takeNum(cInline, 1000); if (cInline !== undefined) size = parseSize(cInline); }
    if (flags.includes('-a')) {
      const v = aInline ?? (positional.length > 0 && /^\d+$/.test(positional[0]) ? positional.shift() : undefined);
      if (v) suffixLen = parseInt(v, 10) || 2;
    }

    const file = positional.shift();
    prefix = positional.shift();

    let content: string;
    if (file) {
      const resolvedFile = resolvePath(store.cwd, file);
      const node = store.getNodeResolved(resolvedFile);
      if (!node) {
        const kind = pathErrorKind(store, resolvedFile, file) ?? 'ENOENT';
        return { stdout: '', stderr: `split: ${file}: ${PATH_ERROR_MESSAGES[kind]}`, exitCode: 1 };
      }
      if (node.type === 'd') return { stdout: '', stderr: `split: ${file}: Es un directorio`, exitCode: 1 };
      if (node.type === '-' && !canRead(node.permissions)) {
        return { stdout: '', stderr: `split: ${file}: Permission denied`, exitCode: 1 };
      }
      const read = store.readFile(resolvedFile);
      if (read === null) return { stdout: '', stderr: `split: ${file}: No existe el archivo`, exitCode: 1 };
      content = read;
    } else if (stdin !== undefined) {
      content = stdin;
      prefix = prefix ?? file;
    } else {
      return { stdout: '', stderr: 'split: uso: split [-l N|-b N] archivo [prefijo]', exitCode: 1 };
    }

    const outPrefix = prefix ?? 'x';
    const chunks: string[] = [];
    if (mode === 'lines') {
      const lines = content.split('\n');
      const hasTrailing = lines.length > 0 && lines[lines.length - 1] === '';
      if (hasTrailing) lines.pop();
      for (let i = 0; i < lines.length; i += size) {
        const part = lines.slice(i, i + size);
        chunks.push(part.join('\n') + '\n');
      }
      if (chunks.length === 0) chunks.push('');
    } else {
      for (let i = 0; i < content.length; i += size) chunks.push(content.slice(i, i + size));
      if (chunks.length === 0) chunks.push('');
    }

    for (let i = 0; i < chunks.length; i++) {
      const name = outPrefix + suffix(i, suffixLen);
      const targetResolved = resolvePath(store.cwd, name);
      const ok = store.createFile(targetResolved, chunks[i]);
      if (!ok) {
        const existing = store.getNodeResolved(targetResolved);
        if (existing?.type === 'd') return { stdout: '', stderr: `split: ${name}: Es un directorio`, exitCode: 1 };
        const parent = store.getNodeResolved(dirname(targetResolved));
        if (!parent) {
          const kind = pathErrorKind(store, targetResolved, name) ?? 'ENOENT';
          return { stdout: '', stderr: `split: ${name}: ${PATH_ERROR_MESSAGES[kind]}`, exitCode: 1 };
        }
        if (parent.type !== 'd') return { stdout: '', stderr: `split: ${name}: No es un directorio`, exitCode: 1 };
        if (!canWrite(parent.permissions)) return { stdout: '', stderr: `split: ${name}: Permission denied`, exitCode: 1 };
        return { stdout: '', stderr: `split: ${name}: Permission denied`, exitCode: 1 };
      }
    }

    return { stdout: '', stderr: '', exitCode: 0 };
  },
};
