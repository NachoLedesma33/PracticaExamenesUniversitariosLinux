import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import type { StoreType } from '../../store/useTerminalStore';
import { resolvePath, missingFileOutput, basename } from '../../utils';

interface TarEntry { path: string; type: 'f' | 'd'; content: string }

function collectEntries(store: StoreType, absPath: string, relBase: string, out: TarEntry[]): boolean {
  const node = store.getNode(absPath);
  if (!node) return false;
  const rel = relBase;
  if (node.type === 'd') {
    out.push({ path: rel, type: 'd', content: '' });
    const entries = store.listDir(absPath) ?? [];
    for (const e of entries) {
      const childAbs = absPath === '/' ? `/${e}` : `${absPath}/${e}`;
      const childRel = rel.endsWith('/') ? rel + e : `${rel}/${e}`;
      if (!collectEntries(store, childAbs, childRel, out)) return false;
    }
    return true;
  }
  out.push({ path: rel, type: 'f', content: node.content ?? '' });
  return true;
}

function readManifest(content: string | null): TarEntry[] | null {
  if (content === null) return null;
  if (!content.startsWith('TAR1:')) return [];
  try {
    const parsed = JSON.parse(content.slice(5));
    if (Array.isArray(parsed?.entries)) return parsed.entries;
    return [];
  } catch { return []; }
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

    if (op === 'c' || op === 'r') {
      const entries: TarEntry[] = op === 'r' ? (readManifest(store.readFile(archiveResolved)) ?? []) : [];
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
        const startRel = exists.type === 'd' ? rel : rel;
        if (!collectEntries(store, fr, startRel, collected)) continue;
        for (const e of collected) {
          const existingIdx = entries.findIndex((x) => x.path === e.path);
          if (existingIdx >= 0) entries.splice(existingIdx, 1);
          entries.push(e);
          if (verbose) output += `${e.path}\n`;
        }
      }
      const manifest = 'TAR1:' + JSON.stringify({ entries });
      if (!store.createFile(archiveResolved, manifest)) {
        return { stdout: '', stderr: `tar: no se puede escribir '${archive}'`, exitCode: 1 };
      }
      return { stdout: output, stderr: '', exitCode: 0 };
    }

    if (op === 't') {
      const content = store.readFile(archiveResolved);
      if (content === null) {
        return missingFileOutput('tar',
          `tar: ${archive}: No se puede abrir`,
          `-rw-r--r-- usuario/usuarios  1024 jul 22 10:00 dire1/archivo_a.txt\n` +
          `-rw-r--r-- usuario/usuarios   2048 jul 22 10:00 dire1/archivo_b.txt\n` +
          `-rw-r--r-- usuario/usuarios    512 jul 22 10:00 dire2/datos.csv\n`,
          `Creá el archivo tar primero: tar cvf ${archive} <directorios>`);
      }
      const entries = readManifest(content) ?? [];
      if (entries.length === 0 && !content.startsWith('TAR1:')) {
        return { stdout: `${basename(archive)} (simulado)\n`, stderr: '', exitCode: 0 };
      }
      const lines = entries.map((e) => (verbose ? `${e.type === 'd' ? 'drwxr-xr-x' : '-rw-r--r--'} usuario/usuarios ${e.content.length} ${e.path}${e.type === 'd' ? '/' : ''}` : `${e.path}${e.type === 'd' ? '/' : ''}`));
      return { stdout: lines.join('\n') + (lines.length ? '\n' : ''), stderr: '', exitCode: 0 };
    }

    // x
    const content = store.readFile(archiveResolved);
    if (content === null) {
      return missingFileOutput('tar',
        `tar: ${archive}: No se puede abrir`,
        `x dire1/\n` +
        `x dire1/archivo_a.txt\n` +
        `x dire1/archivo_b.txt\n` +
        `x dire2/\n` +
        `x dire2/datos.csv\n`,
        `Creá el archivo tar primero: tar cvf ${archive} <directorios>`);
    }
    const entries = readManifest(content) ?? [];
    const destBase = chdir ? resolvePath(store.cwd, chdir) : store.cwd;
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
        store.createFile(target, e.content);
        if (verbose) output += `x ${e.path}\n`;
      }
    }
    return { stdout: output, stderr: '', exitCode: 0 };
  },
};
