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

interface MatchCtx {
  groupMap: Record<number, string>;
  userMap: Record<number, string>;
  now: number;
}

/** ¿El nodo cumple TODOS los tests de una rama de la expresión (AND implícito)? */
function nodeMatches(o: FindOpts, ctx: MatchCtx, store: StoreType, node: VFSNode, entry: string, depth: number, fullPath: string): boolean {
  const typeMatches = (t: string): boolean => {
    if (t === 'f') return node.type === '-';
    if (t === 'd') return node.type === 'd';
    return node.type === t;
  };
  if (o.namePattern && !globToRegExp(o.namePattern).test(entry)) return false;
  if (o.inamePattern && !globToRegExp(o.inamePattern.toLowerCase()).test(entry.toLowerCase())) return false;
  if (o.typeFilters.length > 0 && !o.typeFilters.some(typeMatches)) return false;
  if (o.permFilter && !(node.permissions?.mode === o.permFilter || node.permissions?.mode === o.permFilter.slice(1))) return false;
  if (o.gidFilter !== undefined && node.permissions?.group !== ctx.groupMap[o.gidFilter]) return false;
  if (o.uidFilter !== undefined && node.permissions?.owner !== ctx.userMap[o.uidFilter]) return false;
  if (o.userFilter && node.permissions?.owner !== o.userFilter) return false;
  if (o.groupFilter && node.permissions?.group !== o.groupFilter) return false;
  if (o.sizeFilter) {
    const spec = parseSizeSpec(o.sizeFilter);
    if (spec) {
      const len = node.type === 'd' ? 0 : (node.content?.length ?? 0);
      if (spec.min !== undefined && len < spec.min) return false;
      if (spec.max !== undefined && len > spec.max) return false;
    }
  }
  if (o.inumFilter !== undefined && node.inode !== o.inumFilter) return false;
  if (o.mtimeFilter && !matchesAge(o.mtimeFilter, node.mtime, ctx.now)) return false;
  if (o.atimeFilter && !matchesAge(o.atimeFilter, node.atime, ctx.now)) return false;
  if (o.ctimeFilter && !matchesAge(o.ctimeFilter, node.ctime, ctx.now)) return false;
  if (o.newerFilter) {
    const ref = store.getNode(resolvePath(store.cwd, o.newerFilter));
    if (!((node.mtime ?? 0) > (ref?.mtime ?? 0))) return false;
  }
  if (o.emptyFilter) {
    const empty = node.type === 'd' ? (store.listDir(fullPath)?.length ?? 0) === 0 : (node.content?.length ?? 0) === 0;
    if (!empty) return false;
  }
  if (o.mindepth !== undefined && depth < o.mindepth) return false;
  return true;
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
  const ctx: MatchCtx = { groupMap: parseGroupFile(store), userMap: parsePasswdFile(store), now: Date.now() };
  const startNode = store.getNode(dir);
  if (!startNode) return results;

  const walk = (currentDir: string, depth: number): void => {
    const entries = store.listDir(currentDir);
    if (!entries) return;
    for (const entry of entries) {
      const full = (currentDir === '/' ? `/${entry}` : `${currentDir}/${entry}`);
      const node: VFSNode | null = store.getNode(full);
      if (!node) continue;
      const d = depth + 1;
      if (nodeMatches(fullOpts, ctx, store, node, entry, d, full)) results.push(full);
      if (node.type === 'd') {
        if (fullOpts.maxdepth === undefined || d < fullOpts.maxdepth) walk(full, d);
      }
    }
  };

  // GNU: el punto de partida también se evalúa (profundidad 0).
  const startName = dir === '/' ? '/' : dir.slice(dir.lastIndexOf('/') + 1);
  if (nodeMatches(fullOpts, ctx, store, startNode, startName, 0, dir)) results.push(dir);
  if (startNode.type === 'd' && (fullOpts.maxdepth === undefined || fullOpts.maxdepth > 0)) walk(dir, 0);
  return results;
}

export const find: CommandHandler = {
  name: 'find',
  execute: (args) => {
    const store = useTerminalStore.getState();
    const positional: string[] = [];
    let opts: FindOpts = { typeFilters: [] };
    const branches: FindOpts[] = [];
    let lsFlag = false;
    let deleteFlag = false;
    let printFlag = false;
    let execCmd: string[] | undefined;

    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      const next = () => args[++i] ?? '';
      switch (a) {
        case '-name': opts.namePattern = next(); break;
        case '-iname': opts.inamePattern = next(); break;
        case '-type': opts.typeFilters.push(next()); break;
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
        // -o general (GNU): cierra la rama actual y abre otra; cada rama es un
        // AND de tests y la expresión es la unión (OR) de las ramas.
        case '-o': case '-or':
          branches.push(opts);
          opts = { typeFilters: [] };
          break;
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

    const allBranches: FindOpts[] = branches.length > 0 ? [...branches, opts] : [opts];
    // -maxdepth/-mindepth son globales en GNU: el último valor visto manda en todas las ramas.
    const globalMaxdepth = [...allBranches].reverse().find((b) => b.maxdepth !== undefined)?.maxdepth;
    const globalMindepth = [...allBranches].reverse().find((b) => b.mindepth !== undefined)?.mindepth;
    if (globalMaxdepth !== undefined) for (const b of allBranches) b.maxdepth = globalMaxdepth;
    if (globalMindepth !== undefined) for (const b of allBranches) b.mindepth = globalMindepth;

    const collect = (o: FindOpts): string[] => {
      const found: string[] = [];
      for (const sp of startPoints) {
        if (!store.getNode(sp.resolved)) continue;
        const matches = findRecursive(sp.resolved, store, o.namePattern, o.typeFilters[0], o.permFilter, o.gidFilter, o.uidFilter, o.sizeFilter, o);
        found.push(...matches);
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

    let results: string[];
    if (allBranches.length === 1) {
      results = collect(allBranches[0]!);
    } else {
      // Universo en orden de recorrido; pasa si cumple ALGUNA rama.
      const universe = collect({ typeFilters: [] });
      const ctx: MatchCtx = { groupMap: parseGroupFile(store), userMap: parsePasswdFile(store), now: Date.now() };
      results = universe.filter((p) => {
        const node = store.getNode(p);
        if (!node) return false;
        const sp = startPoints.find((s) => p === s.resolved || p.startsWith(s.resolved === '/' ? '/' : s.resolved + '/'));
        const seg = (x: string) => x.split('/').filter(Boolean).length;
        const depth = sp ? seg(p) - seg(sp.resolved) : 0;
        const entry = p === '/' ? '/' : p.slice(p.lastIndexOf('/') + 1);
        return allBranches.some((o) =>
          (o.maxdepth === undefined || depth <= o.maxdepth) &&
          nodeMatches(o, ctx, store, node, entry, depth, p));
      });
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
