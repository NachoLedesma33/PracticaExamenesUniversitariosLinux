import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import type { StoreType } from '../../store/useTerminalStore';
import { resolvePath, missingFileOutput, dirname } from '../../utils';
import { canRead, canWrite } from '../access';
import { pathErrorKind, PATH_ERROR_MESSAGES } from '../path-error';

interface TarEntry { path: string; type: 'f' | 'd'; content: string }

/** Recolecta entradas validando lectura (F7). Devuelve el motivo de error o null si ok. */
function collectEntries(store: StoreType, absPath: string, relBase: string, out: TarEntry[]): string | null {
  const node = store.getNode(absPath);
  if (!node) return 'missing';
  const resolved = store.getNodeResolved(absPath);
  const rel = relBase;
  if (node.type === 'd') {
    if (resolved && !canRead(resolved.permissions)) return 'Permission denied';
    out.push({ path: rel, type: 'd', content: '' });
    const entries = store.listDir(absPath) ?? [];
    for (const e of entries) {
      const childAbs = absPath === '/' ? `/${e}` : `${absPath}/${e}`;
      const childRel = rel.endsWith('/') ? rel + e : `${rel}/${e}`;
      const err = collectEntries(store, childAbs, childRel, out);
      if (err) return err;
    }
    return null;
  }
  if (node.type === '-' && !canRead(node.permissions)) return 'Permission denied';
  if (node.type === 'l' && resolved?.type === '-' && !canRead(resolved.permissions)) return 'Permission denied';
  out.push({ path: rel, type: 'f', content: node.content ?? '' });
  return null;
}

function readManifest(content: string | null): TarEntry[] | null {
  if (content === null) return null;
  if (!content.startsWith('TAR1:')) return null;
  try {
    const parsed = JSON.parse(content.slice(5));
    if (Array.isArray(parsed?.entries)) return parsed.entries;
    return null;
  } catch { return null; }
}

export const tar: CommandHandler = {
  name: 'tar',
  execute: (args, flags) => {
    const store = useTerminalStore.getState();

    let rest = [...args];
    let modeLetters = '';

    const first = rest[0] ?? '';
    if (/^[a-z]+$/i.test(first) && /[ctxr]/.test(first) && !store.getNode(resolvePath(store.cwd, first))) {
      modeLetters = first;
      rest = rest.slice(1);
    }
    const hasFlag = (ch: string) => flags.includes('-' + ch);
    const op = modeLetters.includes('c') || hasFlag('c') ? 'c'
      : modeLetters.includes('t') || hasFlag('t') ? 't'
      : modeLetters.includes('x') || hasFlag('x') ? 'x'
      : modeLetters.includes('r') || hasFlag('r') ? 'r'
      : modeLetters.includes('A') || hasFlag('A') ? 'r'
      : '';
    const verbose = modeLetters.includes('v') || hasFlag('v');
    const hasF = modeLetters.includes('f') || hasFlag('f');

    // -C dir: si hay flag -C, el directorio es el último operando en modo x, o el que acompaña a los archivos en modo c
    let chdir: string | undefined;
    if (hasFlag('C')) {
      // heuristic: en `tar -xvf arch -C dir` args = [arch, dir]; en `tar -C dir -cf arch files` args=[dir, arch, files...]
      // tomamos el operando que existe como directorio y no es el archivo
      for (const cand of rest) {
        const node = store.getNode(resolvePath(store.cwd, cand));
        if (node?.type === 'd') { chdir = cand; break; }
      }
      if (chdir) rest = rest.filter((a) => a !== chdir);
      else {
        // -C presente pero ningún operando es un directorio existente: antes
        // se ignoraba y extraía al cwd en silencio.
        const cand = rest[rest.length - 1] ?? '';
        const candNode = cand ? store.getNodeResolved(resolvePath(store.cwd, cand)) : undefined;
        if (candNode && candNode.type !== 'd') {
          return { stdout: '', stderr: `tar: ${cand}: No es un directorio`, exitCode: 1 };
        }
        const kind = cand ? (pathErrorKind(store, resolvePath(store.cwd, cand), cand) ?? 'ENOENT') : 'ENOENT';
        return { stdout: '', stderr: `tar: ${cand}: ${PATH_ERROR_MESSAGES[kind]}`, exitCode: 1 };
      }
    }

    let archive: string | undefined;
    if (hasF || rest.length > 0) {
      archive = rest.shift();
    }
    if (!op || !archive) {
      return { stdout: '', stderr: 'tar: uso: tar cvf/tvf/xvf archivo.tar [archivos...]', exitCode: 1 };
    }
    const archiveResolved = resolvePath(store.cwd, archive);
    const files = rest;

    // F7: el archivo destino se valida antes de escribir nada.
    const archiveWriteError = (): string | null => {
      const existing = store.getNodeResolved(archiveResolved);
      if (existing?.type === 'd') return `tar: ${archive}: Es un directorio`;
      if (existing?.type === '-' && !canWrite(existing.permissions)) return `tar: ${archive}: Permission denied`;
      if (!existing) {
        if (store.getNode(archiveResolved)) return `tar: ${archive}: No existe el archivo o el directorio`;
        const parent = store.getNodeResolved(dirname(archiveResolved));
        if (!parent) {
          const kind = pathErrorKind(store, archiveResolved, archive) ?? 'ENOENT';
          return `tar: ${archive}: ${PATH_ERROR_MESSAGES[kind]}`;
        }
        if (parent.type !== 'd') return `tar: ${archive}: No es un directorio`;
        if (!canWrite(parent.permissions)) return `tar: ${archive}: Permission denied`;
      }
      return null;
    };

    if (op === 'c' || op === 'r') {
      const writeErr = archiveWriteError();
      if (writeErr) return { stdout: '', stderr: writeErr, exitCode: 1 };
      let entries: TarEntry[] = [];
      if (op === 'r') {
        const existingArchive = store.getNodeResolved(archiveResolved);
        if (existingArchive) {
          if (existingArchive.type === '-' && !canRead(existingArchive.permissions)) {
            return { stdout: '', stderr: `tar: ${archive}: Permission denied`, exitCode: 1 };
          }
          const parsed = readManifest(store.readFile(archiveResolved));
          if (!parsed) return { stdout: '', stderr: `tar: ${archive}: no parece un archivo tar`, exitCode: 1 };
          entries = parsed;
        }
      }
      let output = '';
      const baseCwd = chdir ? resolvePath(store.cwd, chdir) : store.cwd;
      for (const f of files) {
        const fr = resolvePath(baseCwd, f);
        const exists = store.getNode(fr);
        if (!exists) {
          return missingFileOutput('tar',
            `tar: ${f}: No existe`,
            `dire1/\n` +
            `dire1/archivo_a.txt\n` +
            `dire1/archivo_b.txt\n` +
            `dire2/\n` +
            `dire2/datos.csv\n`,
            `Creá el directorio o archivo primero: mkdir ${f} o touch ${f}`);
        }
        const rel = f.replace(/^\.\//, '').replace(/\/$/, '');
        const collected: TarEntry[] = [];
        const collectErr = collectEntries(store, fr, rel, collected);
        if (collectErr === 'missing') continue;
        if (collectErr) {
          return { stdout: '', stderr: `tar: ${f}: ${collectErr}`, exitCode: 1 };
        }
        for (const e of collected) {
          const existingIdx = entries.findIndex((x) => x.path === e.path);
          if (existingIdx >= 0) entries.splice(existingIdx, 1);
          entries.push(e);
          if (verbose) output += `${e.path}\n`;
        }
      }
      const manifest = 'TAR1:' + JSON.stringify({ entries });
      if (!store.createFile(archiveResolved, manifest)) {
        return { stdout: '', stderr: `tar: ${archive}: Permission denied`, exitCode: 1 };
      }
      return { stdout: output, stderr: '', exitCode: 0 };
    }

    if (op === 't') {
      const archiveNode = store.getNodeResolved(archiveResolved);
      if (!archiveNode) {
        return missingFileOutput('tar',
          `tar: ${archive}: No se puede abrir`,
          `-rw-r--r-- usuario/usuarios  1024 jul 22 10:00 dire1/archivo_a.txt\n` +
          `-rw-r--r-- usuario/usuarios   2048 jul 22 10:00 dire1/archivo_b.txt\n` +
          `-rw-r--r-- usuario/usuarios    512 jul 22 10:00 dire2/datos.csv\n`,
          `Creá el archivo tar primero: tar cvf ${archive} <directorios>`);
      }
      if (archiveNode.type === 'd') {
        return { stdout: '', stderr: `tar: ${archive}: Es un directorio`, exitCode: 1 };
      }
      if (archiveNode.type === '-' && !canRead(archiveNode.permissions)) {
        return { stdout: '', stderr: `tar: ${archive}: Permission denied`, exitCode: 1 };
      }
      const content = store.readFile(archiveResolved);
      if (content === null) {
        return missingFileOutput('tar',
          `tar: ${archive}: No se puede abrir`,
          `-rw-r--r-- usuario/usuarios  1024 jul 22 10:00 dire1/archivo_a.txt\n` +
          `-rw-r--r-- usuario/usuarios   2048 jul 22 10:00 dire1/archivo_b.txt\n` +
          `-rw-r--r-- usuario/usuarios    512 jul 22 10:00 dire2/datos.csv\n`,
          `Creá el archivo tar primero: tar cvf ${archive} <directorios>`);
      }
      const entries = readManifest(content);
      if (!entries) {
        return { stdout: '', stderr: `tar: ${archive}: no parece un archivo tar`, exitCode: 1 };
      }
      const sizeW = Math.max(1, ...entries.map((e) => String(e.content.length).length));
      const lines = entries.map((e) => (verbose ? `${e.type === 'd' ? 'drwxr-xr-x' : '-rw-r--r--'} usuario/usuarios ${String(e.content.length).padStart(sizeW)} ${e.path}${e.type === 'd' ? '/' : ''}` : `${e.path}${e.type === 'd' ? '/' : ''}`));
      return { stdout: lines.join('\n') + (lines.length ? '\n' : ''), stderr: '', exitCode: 0 };
    }

    // x
    const archiveNodeX = store.getNodeResolved(archiveResolved);
    if (!archiveNodeX) {
      return missingFileOutput('tar',
        `tar: ${archive}: No se puede abrir`,
        `x dire1/\n` +
        `x dire1/archivo_a.txt\n` +
        `x dire1/archivo_b.txt\n` +
        `x dire2/\n` +
        `x dire2/datos.csv\n`,
        `Creá el archivo tar primero: tar cvf ${archive} <directorios>`);
    }
    if (archiveNodeX.type === 'd') {
      return { stdout: '', stderr: `tar: ${archive}: Es un directorio`, exitCode: 1 };
    }
    if (archiveNodeX.type === '-' && !canRead(archiveNodeX.permissions)) {
      return { stdout: '', stderr: `tar: ${archive}: Permission denied`, exitCode: 1 };
    }
    const contentX = store.readFile(archiveResolved);
    if (contentX === null) {
      return missingFileOutput('tar',
        `tar: ${archive}: No se puede abrir`,
        `x dire1/\n` +
        `x dire1/archivo_a.txt\n` +
        `x dire1/archivo_b.txt\n` +
        `x dire2/\n` +
        `x dire2/datos.csv\n`,
        `Creá el archivo tar primero: tar cvf ${archive} <directorios>`);
    }
    const entries = readManifest(contentX);
    if (!entries) {
      return { stdout: '', stderr: `tar: ${archive}: no parece un archivo tar`, exitCode: 1 };
    }
    const destBase = chdir ? resolvePath(store.cwd, chdir) : store.cwd;
    const destNode = store.getNodeResolved(destBase);
    if (!destNode) {
      const kind = pathErrorKind(store, destBase, chdir) ?? 'ENOENT';
      return { stdout: '', stderr: `tar: ${chdir ?? destBase}: ${PATH_ERROR_MESSAGES[kind]}`, exitCode: 1 };
    }
    if (destNode.type !== 'd') {
      return { stdout: '', stderr: `tar: ${chdir ?? destBase}: No es un directorio`, exitCode: 1 };
    }
    if (!canWrite(destNode.permissions)) {
      return { stdout: '', stderr: `tar: ${chdir ?? destBase}: Permission denied`, exitCode: 1 };
    }
    let output = '';
    for (const e of entries) {
      const clean = e.path.replace(/^\//, '').replace(/\.\.\//g, '');
      const target = destBase === '/' ? `/${clean}` : `${destBase}/${clean}`;
      if (e.type === 'd') {
        // crear directorios intermedios
        const parts = target.split('/').filter(Boolean);
        let cur = '';
        for (const p of parts) { cur += '/' + p; store.createDir(cur); }
        if (verbose) output += `x ${e.path}/\n`;
      } else {
        const parent = target.slice(0, target.lastIndexOf('/')) || '/';
        const pparts = parent.split('/').filter(Boolean);
        let cur = '';
        for (const p of pparts) { cur += '/' + p; if (!store.getNode(cur)) store.createDir(cur); }
        if (!store.createFile(target, e.content)) {
          return { stdout: output, stderr: `tar: ${e.path}: Permission denied`, exitCode: 1 };
        }
        if (verbose) output += `x ${e.path}\n`;
      }
    }
    return { stdout: output, stderr: '', exitCode: 0 };
  },
};
