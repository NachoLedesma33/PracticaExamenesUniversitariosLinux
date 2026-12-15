import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath, basename, dirname } from '../../utils';
import { canRead, canWrite } from '../access';
import { pathErrorKind, PATH_ERROR_MESSAGES } from '../path-error';

function encode(text: string, marker: string): string {
  return marker + encodeURIComponent(text);
}

function decode(content: string, marker: string): string | null {
  if (!content.startsWith(marker)) return null;
  try { return decodeURIComponent(content.slice(marker.length)); } catch { return null; }
}

function stripExt(file: string, ext: string): string {
  return file.endsWith(ext) ? file.slice(0, -ext.length) : file;
}

function gzipOne(args: string[], flags: string[], stdin: string | undefined, marker: string, ext: string, cmdName: string): { stdout: string; stderr: string; exitCode: number } {
  const store = useTerminalStore.getState();
  const decompress = flags.includes('-d') || flags.includes('--decompress');
  const keep = flags.includes('-k') || flags.includes('--keep');
  const toStdout = flags.includes('-c') || flags.includes('--stdout');
  const levelFlag = flags.find((f) => /^-([1-9])$/.test(f));
  const level = levelFlag ? levelFlag.slice(1) : undefined;

  if (args.length === 0 && stdin === undefined && !decompress) {
    return { stdout: '', stderr: `${cmdName}: uso: ${cmdName} [-1..-9] archivo`, exitCode: 1 };
  }
  if (args.length === 0 && stdin !== undefined) {
    const out = decompress ? (decode(stdin, marker) ?? stdin) : encode(stdin, marker);
    return { stdout: out + '\n', stderr: '', exitCode: 0 };
  }

  const writeError = (targetDisplay: string, targetResolved: string): string => {
    const existing = store.getNodeResolved(targetResolved);
    if (existing?.type === 'd') return `${cmdName}: ${targetDisplay}: Es un directorio`;
    if (existing?.type === '-' && !canWrite(existing.permissions)) return `${cmdName}: ${targetDisplay}: Permission denied`;
    const kind = pathErrorKind(store, targetResolved, targetDisplay);
    if (kind) return `${cmdName}: ${targetDisplay}: ${PATH_ERROR_MESSAGES[kind]}`;
    return `${cmdName}: ${targetDisplay}: Permission denied`;
  };

  let output = '';
  for (const file of args) {
    const resolved = resolvePath(store.cwd, file);
    // F7: existencia/tipo/lectura antes de leer, comprimir o borrar el origen.
    const node = store.getNodeResolved(resolved);
    if (!node) {
      const kind = pathErrorKind(store, resolved, file) ?? 'ENOENT';
      return { stdout: output, stderr: `${cmdName}: ${file}: ${PATH_ERROR_MESSAGES[kind]}`, exitCode: 1 };
    }
    if (node.type === 'd') return { stdout: output, stderr: `${cmdName}: ${file}: Es un directorio`, exitCode: 1 };
    if (node.type === '-' && !canRead(node.permissions)) {
      return { stdout: output, stderr: `${cmdName}: ${file}: Permission denied`, exitCode: 1 };
    }
    const content = store.readFile(resolved);
    if (content === null) {
      return { stdout: output, stderr: `${cmdName}: ${file}: No existe el archivo`, exitCode: 1 };
    }
    if (decompress) {
      const text = decode(content, marker);
      if (text === null) return { stdout: output, stderr: `${cmdName}: ${file}: formato no reconocido`, exitCode: 1 };
      // Sin el sufijo esperado no hay destino seguro: descomprimir sobre el
      // mismo nombre pisaría y luego borraría el archivo de entrada.
      if (!toStdout && !file.endsWith(ext)) {
        return { stdout: output, stderr: `${cmdName}: ${file}: sufijo desconocido -- ignorado`, exitCode: 1 };
      }
      const targetName = stripExt(file, ext);
      const targetResolved = resolvePath(store.cwd, targetName);
      if (toStdout) output += text.endsWith('\n') || text === '' ? text : text + '\n';
      else if (!store.createFile(targetResolved, text)) return { stdout: output, stderr: writeError(targetName, targetResolved), exitCode: 1 };
      if (!keep && !toStdout) store.removeNode(resolved);
      if (!toStdout) output += `${targetName} descomprimido\n`;
    } else {
      // Comprimir un .gz sobre sí mismo lo pisaba y borraba el original.
      if (!toStdout && file.endsWith(ext)) {
        return { stdout: output, stderr: `${cmdName}: ${file}: ya tiene el sufijo ${ext}; sin cambios`, exitCode: 1 };
      }
      const targetName = file.endsWith(ext) ? file : file + ext;
      const targetResolved = resolvePath(store.cwd, targetName);
      const encoded = encode(content, marker);
      if (toStdout) output += encoded + '\n';
      else if (!store.createFile(targetResolved, encoded)) return { stdout: output, stderr: writeError(targetName, targetResolved), exitCode: 1 };
      if (!keep && !toStdout) store.removeNode(resolved);
      if (!toStdout) output += `${targetName} comprimido${level ? ` (nivel ${level})` : ''}\n`;
    }
  }
  return { stdout: output, stderr: '', exitCode: 0 };
}

export const gzip: CommandHandler = {
  name: 'gzip',
  execute: (args, flags, stdin) => gzipOne(args, flags, stdin, 'GZ1:', '.gz', 'gzip'),
};

export const gunzip: CommandHandler = {
  name: 'gunzip',
  execute: (args, flags, stdin) => gzipOne(args, [...flags, '-d'], stdin, 'GZ1:', '.gz', 'gunzip'),
};

export const zcat: CommandHandler = {
  name: 'zcat',
  execute: (args, _flags, stdin) => {
    void _flags;
    const store = useTerminalStore.getState();
    if (args.length === 0) {
      if (stdin === undefined) return { stdout: '', stderr: 'zcat: uso: zcat archivo.gz', exitCode: 1 };
      const text = decode(stdin, 'GZ1:') ?? decode(stdin, 'Z1:') ?? stdin;
      return { stdout: text.endsWith('\n') || text === '' ? text : text + '\n', stderr: '', exitCode: 0 };
    }
    let output = '';
    for (const file of args) {
      const resolved = resolvePath(store.cwd, file);
      const node = store.getNodeResolved(resolved);
      if (!node) {
        const kind = pathErrorKind(store, resolved, file) ?? 'ENOENT';
        return { stdout: output, stderr: `zcat: ${file}: ${PATH_ERROR_MESSAGES[kind]}`, exitCode: 1 };
      }
      if (node.type === 'd') return { stdout: output, stderr: `zcat: ${file}: Es un directorio`, exitCode: 1 };
      if (node.type === '-' && !canRead(node.permissions)) {
        return { stdout: output, stderr: `zcat: ${file}: Permission denied`, exitCode: 1 };
      }
      const content = store.readFile(resolved);
      if (content === null) return { stdout: output, stderr: `zcat: ${file}: No existe el archivo`, exitCode: 1 };
      const text = decode(content, 'GZ1:') ?? decode(content, 'Z1:');
      if (text === null) return { stdout: output, stderr: `zcat: ${file}: formato no reconocido`, exitCode: 1 };
      output += text.endsWith('\n') || text === '' ? text : text + '\n';
    }
    return { stdout: output, stderr: '', exitCode: 0 };
  },
};

export const compress: CommandHandler = {
  name: 'compress',
  execute: (args, flags, stdin) => gzipOne(args, flags, stdin, 'Z1:', '.Z', 'compress'),
};

export const uncompress: CommandHandler = {
  name: 'uncompress',
  execute: (args, flags, stdin) => gzipOne(args, [...flags, '-d'], stdin, 'Z1:', '.Z', 'uncompress'),
};

export { basename, dirname };
