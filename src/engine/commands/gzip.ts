import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath, basename, dirname } from '../../utils';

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
  const store = useTerminalStore.getState() as any;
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

  let output = '';
  for (const file of args) {
    const resolved = resolvePath(store.cwd, file);
    const content = store.readFile(resolved);
    if (content === null) {
      return { stdout: output, stderr: `${cmdName}: ${file}: No existe el archivo`, exitCode: 1 };
    }
    if (decompress) {
      const text = decode(content, marker);
      if (text === null) return { stdout: output, stderr: `${cmdName}: ${file}: formato no reconocido`, exitCode: 1 };
      const targetName = stripExt(file, ext);
      const targetResolved = resolvePath(store.cwd, targetName);
      if (toStdout) output += text.endsWith('\n') || text === '' ? text : text + '\n';
      else if (!store.createFile(targetResolved, text)) return { stdout: output, stderr: `${cmdName}: no se puede escribir '${targetName}'`, exitCode: 1 };
      if (!keep && !toStdout) store.removeNode(resolved);
      if (!toStdout) output += `${targetName} descomprimido\n`;
    } else {
      const targetName = file.endsWith(ext) ? file : file + ext;
      const targetResolved = resolvePath(store.cwd, targetName);
      const encoded = encode(content, marker);
      if (toStdout) output += encoded + '\n';
      else if (!store.createFile(targetResolved, encoded)) return { stdout: output, stderr: `${cmdName}: no se puede escribir '${targetName}'`, exitCode: 1 };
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
    const store = useTerminalStore.getState() as any;
    if (args.length === 0) {
      if (stdin === undefined) return { stdout: '', stderr: 'zcat: uso: zcat archivo.gz', exitCode: 1 };
      const text = decode(stdin, 'GZ1:') ?? decode(stdin, 'Z1:') ?? stdin;
      return { stdout: text.endsWith('\n') || text === '' ? text : text + '\n', stderr: '', exitCode: 0 };
    }
    let output = '';
    for (const file of args) {
      const resolved = resolvePath(store.cwd, file);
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
