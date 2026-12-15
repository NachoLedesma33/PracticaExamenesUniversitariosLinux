import type { CommandHandler, VFSNode } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import type { StoreType } from '../../store/useTerminalStore';
import { resolvePath, dirname } from '../../utils';
import { canWrite } from '../access';
import { executeCommand } from '../executor';
import { globToRegExp } from '../expansion';

const DAY = 86400000;

function parseGroupFile(store: StoreType): Record<number, string> {
  const groups: Record<number, string> = {};
  const node = store.getNode('/etc/group');
  if (!node?.content) return groups;
  for (const line of node.content.split('\n')) {
    const parts = line.split(':');
    if (parts.length >= 3) {
      const gid = parseInt(parts[2], 10);
      if (!isNaN(gid)) groups[gid] = parts[0];
    }
  }
  return groups;
}

function parsePasswdFile(store: StoreType): Record<number, string> {
  const users: Record<number, string> = {};
  const node = store.getNode('/etc/passwd');
  if (!node?.content) return users;
  for (const line of node.content.split('\n')) {
    const parts = line.split(':');
    if (parts.length >= 3) {
      const uid = parseInt(parts[2], 10);
      if (!isNaN(uid)) users[uid] = parts[0];
    }
  }
  return users;
}

interface LsWidths { owner: number; group: number; size: number }

function sizeOf(node: VFSNode): number {
  return node.type === 'l' ? (node.linkTarget?.length ?? 0) : (node.content ? node.content.length : 0);
}

function formatLsLike(node: VFSNode, fullPath: string, w?: LsWidths): string {
  const perms = node.permissions?.mode || 'rwxr-xr-x';
  const owner = node.permissions?.owner || 'root';
  const group = node.permissions?.group || 'root';
  const size = sizeOf(node);
  const widths: LsWidths = w ?? { owner: owner.length, group: group.length, size: String(size).length };
  const d = new Date(node.mtime ?? Date.now());
  const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const dateStr = `${months[d.getMonth()]} ${String(d.getDate()).padStart(2, ' ')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const name = node.type === 'l' && node.linkTarget ? `${fullPath} -> ${node.linkTarget}` : fullPath;
  return `${node.type}${perms}   1 ${owner.padEnd(widths.owner)} ${group.padEnd(widths.group)} ${String(size).padStart(widths.size)} ${dateStr} ${name}`;
}

function lsWidths(nodes: (VFSNode | null | undefined)[]): LsWidths {
  const present = nodes.filter((n): n is VFSNode => !!n);
  return {
    owner: Math.max(1, ...present.map((n) => (n.permissions?.owner || 'root').length)),
    group: Math.max(1, ...present.map((n) => (n.permissions?.group || 'root').length)),
    size: Math.max(1, ...present.map((n) => String(sizeOf(n)).length)),
  };
}

function parseSizeSpec(spec: string): { min?: number; max?: number } | null {
  const match = spec.match(/^([+-])?(\d+)([cwbkMG]?)$/);
  if (!match) return null;
  const sign = match[1];
  const num = parseInt(match[2], 10);
  const unit = match[3];
  let multiplier = 1;
  if (unit === 'k' || unit === 'K') multiplier = 1024;
  else if (unit === 'M') multiplier = 1024 * 1024;
  else if (unit === 'G') multiplier = 1024 * 1024 * 1024;
  else if (unit === 'w') multiplier = 2;
  else if (unit === 'b') multiplier = 512;
  const bytes = num * multiplier;
  if (sign === '+') return { min: bytes + 1 };
  if (sign === '-') return { max: bytes - 1 };
  return { min: bytes, max: bytes };
}

interface FindOpts {
  namePattern?: string;
  inamePattern?: string;
  typeFilters: string[];
  permFilter?: string;
  gidFilter?: number;
  uidFilter?: number;
  userFilter?: string;
  groupFilter?: string;
  sizeFilter?: string;
  inumFilter?: number;
  mtimeFilter?: string;
  atimeFilter?: string;
  ctimeFilter?: string;
  newerFilter?: string;
  maxdepth?: number;
  mindepth?: number;
  emptyFilter?: boolean;
}

function matchesAge(spec: string, ts: number | undefined, now: number): boolean {
  const m = spec.match(/^([+-])?(\d+)$/);
  if (!m || ts === undefined) return false;
  const n = parseInt(m[2], 10);
  const days = Math.floor((now - ts) / DAY);
  if (m[1] === '+') return days > n;
  if (m[1] === '-') return days < n;
  return days === n;
}

export function findRecursive(
  dir: string, store: StoreType,
  namePattern?: string, typeFilter?: string, permFilter?: string,
  gidFilter?: number, uidFilter?: number, sizeFilter?: string,
  opts?: Partial<FindOpts>,
): string[] {
  const results: string[] = [];
  const fullOpts: FindOpts = {
    namePattern, typeFilters: typeFilter ? [typeFilter] : [],
    permFilter, gidFilter, uidFilter, sizeFilter, ...opts,
  };
  const groupMap = parseGroupFile(store);
  const userMap = parsePasswdFile(store);
  const sizeSpec = sizeFilter ? parseSizeSpec(sizeFilter) : undefined;
  const now = Date.now();

  const typeMatches = (node: VFSNode, t: string): boolean => {
    if (t === 'f') return node.type === '-';
    if (t === 'd') return node.type === 'd';
    return node.type === t;
  };

  const walk = (currentDir: string, depth: number): void => {
    const entries = store.listDir(currentDir);
    if (!entries) return;
    for (const entry of entries) {
      const full = (currentDir === '/' ? `/${entry}` : `${currentDir}/${entry}`);
      const node: VFSNode | null = store.getNode(full);
      if (!node) continue;
      const d = depth + 1;

      let matches = true;
      if (matches && namePattern) matches = globToRegExp(namePattern).test(entry);
      if (matches && fullOpts.inamePattern) matches = globToRegExp(fullOpts.inamePattern.toLowerCase()).test(entry.toLowerCase());
      if (matches && fullOpts.typeFilters.length > 0) {
        matches = fullOpts.typeFilters.some((t) => typeMatches(node, t));
      }
      if (matches && fullOpts.permFilter) matches = node.permissions?.mode === fullOpts.permFilter || node.permissions?.mode === fullOpts.permFilter.slice(1);
      if (matches && gidFilter !== undefined) matches = node.permissions?.group === groupMap[gidFilter];
      if (matches && uidFilter !== undefined) matches = node.permissions?.owner === userMap[uidFilter];
      if (matches && fullOpts.userFilter) matches = node.permissions?.owner === fullOpts.userFilter;
      if (matches && fullOpts.groupFilter) matches = node.permissions?.group === fullOpts.groupFilter;
      if (matches && sizeSpec) {
        const len = node.type === 'd' ? 0 : (node.content?.length ?? 0);
        if (sizeSpec.min !== undefined && len < sizeSpec.min) matches = false;
        if (sizeSpec.max !== undefined && len > sizeSpec.max) matches = false;
      }
      if (matches && fullOpts.inumFilter !== undefined) matches = node.inode === fullOpts.inumFilter;
      if (matches && fullOpts.mtimeFilter) matches = matchesAge(fullOpts.mtimeFilter, node.mtime, now);
      if (matches && fullOpts.atimeFilter) matches = matchesAge(fullOpts.atimeFilter, node.atime, now);
      if (matches && fullOpts.ctimeFilter) matches = matchesAge(fullOpts.ctimeFilter, node.ctime, now);
      if (matches && fullOpts.newerFilter) {
        const ref = store.getNode(resolvePath(store.cwd, fullOpts.newerFilter));
        matches = (node.mtime ?? 0) > (ref?.mtime ?? 0);
      }
      if (matches && fullOpts.emptyFilter) {
        matches = node.type === 'd' ? (store.listDir(full)?.length ?? 0) === 0 : (node.content?.length ?? 0) === 0;
      }
      if (matches && fullOpts.mindepth !== undefined && d < fullOpts.mindepth) matches = false;
      if (matches) results.push(full);

      if (node.type === 'd') {
        if (fullOpts.maxdepth === undefined || d < fullOpts.maxdepth) walk(full, d);
      }
    }
  };

  walk(dir, 0);
  return results;
}

export const find: CommandHandler = {
  name: 'find',
  execute: (args) => {
    const store = useTerminalStore.getState();
    const positional: string[] = [];
    const opts: FindOpts = { typeFilters: [] };
    let lsFlag = false;
    let deleteFlag = false;
    let printFlag = false;
    let execCmd: string[] | undefined;
    let orMode = false;
    let secondType: string | undefined;

    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      const next = () => args[++i] ?? '';
      switch (a) {
        case '-name': opts.namePattern = next(); break;
        case '-iname': opts.inamePattern = next(); break;
        case '-type': {
          const t = next();
          if (orMode && secondType === undefined) secondType = t;
          else opts.typeFilters.push(t);
          break;
        }
        case '-perm': opts.permFilter = next(); break;
        case '-gid': opts.gidFilter = parseInt(next(), 10); break;
        case '-uid': opts.uidFilter = parseInt(next(), 10); break;
        case '-user': opts.userFilter = next(); break;
        case '-group': opts.groupFilter = next(); break;
        case '-size': opts.sizeFilter = next(); break;
        case '-inum': opts.inumFilter = parseInt(next(), 10); break;
        case '-mtime': opts.mtimeFilter = next(); break;
        case '-atime': opts.atimeFilter = next(); break;
        case '-ctime': opts.ctimeFilter = next(); break;
        case '-newer': opts.newerFilter = next(); break;
        case '-maxdepth': opts.maxdepth = parseInt(next(), 10); break;
        case '-mindepth': opts.mindepth = parseInt(next(), 10); break;
        case '-empty': opts.emptyFilter = true; break;
        case '-o': case '-or': orMode = true; break;
        case '-ls': lsFlag = true; break;
        case '-delete': deleteFlag = true; break;
        case '-print': printFlag = true; break;
        case '-print0': break;
        case '-exec': case '-execdir': {
          const parts: string[] = [];
          i++;
          while (i < args.length && args[i] !== ';') {
            if (args[i] === '\\') { i++; if (i < args.length) parts.push(args[i]); }
            else if (args[i] !== ';') parts.push(args[i]);
            i++;
          }
          execCmd = parts;
          break;
        }
        case '\\(': case '(': case '-not': case '!': case '-a': case '-and': break;
        case '\\)': case ')': break;
        default: positional.push(a);
      }
    }

    // Puntos de partida explícitos (o cwd si no hay ninguno): un path
    // inexistente es error exit 1 por stderr, nunca búsqueda silenciosa en cwd.
    const startPoints = positional.length > 0
      ? positional.map((p) => ({ display: p, resolved: resolvePath(store.cwd, p) }))
      : [{ display: store.cwd, resolved: store.cwd }];
    const startErrors: string[] = [];

    const collect = (o: FindOpts): string[] => {
      const found: string[] = [];
      for (const sp of startPoints) {
        const node = store.getNode(sp.resolved);
        if (!node) continue;
        const matches = findRecursive(sp.resolved, store, o.namePattern, o.typeFilters[0], o.permFilter, o.gidFilter, o.uidFilter, o.sizeFilter, o);
        if (node.type !== 'd' && matches.length === 0) found.push(sp.resolved);
        else found.push(...matches);
      }
      return found;
    };

    for (const sp of startPoints) {
      if (!store.getNode(sp.resolved)) {
        startErrors.push(`find: '${sp.display}': No existe el archivo o el directorio`);
      }
    }
    const stderrOut = startErrors.join('\n');
    const exitCode = startErrors.length > 0 ? 1 : 0;

    const results = collect(opts);
    if (secondType) {
      const o2: FindOpts = { ...opts, typeFilters: [secondType] };
      const extra = collect(o2);
      const seen = new Set(results);
      for (const r of extra) if (!seen.has(r)) { results.push(r); seen.add(r); }
      results.sort();
    }

    // Fase 5: -delete (implica -depth en GNU): elimina los resultados de
    // adentro hacia afuera, sin imprimirlos (salvo -print explícito).
    // Directorios solo si quedaron vacíos; permisos/inmutables como rm.
    if (deleteFlag) {
      const deleteErrors: string[] = [...startErrors];
      const printed: string[] = [];
      let delExit = exitCode;
      for (const f of [...results].reverse()) {
        const node = store.getNode(f);
        if (!node) continue;
        if (printFlag) printed.push(f);
        if (node.type === 'd') {
          const entries = store.listDir(f);
          if (entries && entries.length > 0) {
            deleteErrors.push(`find: no se puede eliminar '${f}': El directorio no está vacío`);
            delExit = 1;
            continue;
          }
        }
        const parent = store.getNode(dirname(f));
        if (node.attributes?.includes('i') || node.attributes?.includes('a')) {
          deleteErrors.push(`find: no se puede eliminar '${f}': Operation not permitted`);
          delExit = 1;
          continue;
        }
        if (parent && !canWrite(parent.permissions)) {
          deleteErrors.push(`find: no se puede eliminar '${f}': Permission denied`);
          delExit = 1;
          continue;
        }
        if (!store.removeNode(f)) {
          deleteErrors.push(`find: no se puede eliminar '${f}': Operation not permitted`);
          delExit = 1;
        }
      }
      return {
        stdout: printed.map((p) => p + '\n').join(''),
        stderr: deleteErrors.join('\n'),
        exitCode: delExit,
      };
    }

    if (execCmd && results.length > 0) {
      const outputs: string[] = [];
      for (const file of results) {
        const cmd = execCmd.join(' ').replace(/\{\}/g, file);
        const r = executeCommand(cmd, { skipStringExpansion: true });
        if (r.stdout) outputs.push(r.stdout);
      }
      if (lsFlag) {
        const w = lsWidths(results.map((f) => store.getNode(f)));
        const lines = results.map((f) => { const n = store.getNode(f); return n ? formatLsLike(n, f, w) : f; });
        return { stdout: lines.join('\n') + '\n', stderr: stderrOut, exitCode };
      }
      const execOut = outputs.join('');
      return { stdout: execOut || results.join('\n') + '\n', stderr: stderrOut, exitCode };
    }

    if (lsFlag) {
      const w = lsWidths(results.map((f) => store.getNode(f)));
      const lines = results.map((f) => { const n = store.getNode(f); return n ? formatLsLike(n, f, w) : f; });
      return { stdout: lines.join('\n') + '\n', stderr: stderrOut, exitCode };
    }

    return { stdout: results.join('\n') + (results.length ? '\n' : ''), stderr: stderrOut, exitCode };
  },
};
