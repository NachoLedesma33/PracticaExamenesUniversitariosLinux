import type { StateCreator } from 'zustand';
import type { VFS, VFSNode } from '../../types';
import { createVFS, getNextInode, setGlobalInode } from '../../data/vfs-template';
import { normalizePath, basename, dirname, applyUmask, resolvePath } from '../../utils';
import { canWritePerms } from '../../utils/permissions';
import { bootTimeMs } from '../../utils/sim-clock';
import type { AccessCtx } from '../../utils/permissions';
import { createInitialProcesses } from '../../data/processes';
import { DEFAULT_MOUNTS, DEFAULT_ACTIVE_SWAPS, createDefaultSessions, createDefaultAtJobs } from './sessionSlice';

// v3: template enriquecido (dirs del sistema poblados); el VFS guardado viejo ocultaria los nodos nuevos.
const STORAGE_KEY_VFS = 'so-ejercitacion:vfs:v3';
const STORAGE_KEY_INODE = 'so-ejercitacion:inode';
const UNSAFE_SEGMENTS = ['__proto__', 'constructor', 'prototype'];

function persistVFS(vfs: VFS): void {
  try {
    localStorage.setItem(STORAGE_KEY_VFS, JSON.stringify(vfs));
    localStorage.setItem(STORAGE_KEY_INODE, String(getNextInode() - 1));
  } catch {
    /* storage full or unavailable */
  }
}

function loadPersistedVFS(): VFS | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_VFS);
    if (!raw) return null;
    const vfs = JSON.parse(raw) as VFS;
    const inodeRaw = localStorage.getItem(STORAGE_KEY_INODE);
    if (inodeRaw) setGlobalInode(Number(inodeRaw) + 1);
    return vfs;
  } catch {
    return null;
  }
}

function clearPersistedVFS(): void {
  try {
    localStorage.removeItem(STORAGE_KEY_VFS);
    localStorage.removeItem(STORAGE_KEY_INODE);
  } catch {
    /* ignore */
  }
}

export interface FSSlice {
  vfs: VFS;
  resetFS: () => void;
  getNode: (path: string) => VFSNode | null;
  getNodeResolved: (path: string) => VFSNode | null;
  setNode: (path: string, node: VFSNode) => boolean;
  removeNode: (path: string) => boolean;
  createFile: (path: string, content?: string) => boolean;
  createDir: (path: string) => boolean;
  copyNode: (src: string, dest: string) => boolean;
  moveNode: (src: string, dest: string) => boolean;
  nodeExists: (path: string) => boolean;
  listDir: (path: string) => string[] | null;
  readFile: (path: string) => string | null;
  touchNode: (path: string) => boolean;
}

function findNodeInternal(vfs: VFS, path: string, followFinal: boolean, depth = 0): VFSNode | null {
  if (depth > 10) return null;
  const normalized = normalizePath(path);
  if (normalized === '/') return vfs['/'] || null;
  const parts = normalized.split('/').filter(Boolean);
  let node: VFSNode | undefined = vfs['/'];
  if (!node?.children) return null;
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (UNSAFE_SEGMENTS.includes(part)) return null;
    if (!node.children || !node.children[part]) return null;
    node = node.children[part];
    const isLast = i === parts.length - 1;
    if (node.type === 'l' && node.linkTarget && (!isLast || followFinal)) {
      const rest = parts.slice(i + 1);
      // Un destino relativo se resuelve contra el directorio del enlace.
      const linkDir = '/' + parts.slice(0, i).join('/');
      let target = resolvePath(linkDir, node.linkTarget);
      if (rest.length > 0) target = resolvePath(target, rest.join('/'));
      return findNodeInternal(vfs, target, followFinal, depth + 1);
    }
  }
  return node ?? null;
}

function findNode(vfs: VFS, path: string): VFSNode | null {
  return findNodeInternal(vfs, path, false);
}

function resolveFinalTarget(vfs: VFS, path: string): string {
  let current = normalizePath(path);
  for (let d = 0; d < 10; d++) {
    const node = findNodeInternal(vfs, current, false, d);
    if (node?.type === 'l' && node.linkTarget) {
      current = resolvePath(dirname(current), node.linkTarget);
      continue;
    }
    return current;
  }
  return current;
}

function setNodeInTree(vfs: VFS, path: string, node: VFSNode): boolean {
  const normalized = normalizePath(path);
  if (normalized === '/') { vfs['/'] = node; return true; }
  const parts = normalized.split('/').filter(Boolean);
  const name = parts.pop()!;
  if (UNSAFE_SEGMENTS.includes(name)) return false;
  const parentPath = '/' + parts.join('/');
  const parent = findNodeInternal(vfs, parentPath, true);
  if (!parent || parent.type !== 'd' || !parent.children) return false;
  parent.children[name] = node;
  return true;
}

function removeNodeFromTree(vfs: VFS, path: string): boolean {
  const normalized = normalizePath(path);
  if (normalized === '/') return false;
  const parts = normalized.split('/').filter(Boolean);
  const name = parts.pop()!;
  if (UNSAFE_SEGMENTS.includes(name)) return false;
  const parentPath = '/' + parts.join('/');
  const parent = findNodeInternal(vfs, parentPath, true);
  if (!parent || parent.type !== 'd' || !parent.children) return false;
  delete parent.children[name];
  return true;
}

function cloneNode(node: VFSNode): VFSNode {
  const cloned: VFSNode = {
    ...node,
    inode: getNextInode(),
    permissions: { ...node.permissions },
    attributes: node.attributes ? [...node.attributes] : undefined,
  };
  if (node.type === 'd' && node.children) {
    const clonedChildren: Record<string, VFSNode> = {};
    for (const [key, child] of Object.entries(node.children)) {
      clonedChildren[key] = cloneNode(child);
    }
    cloned.children = clonedChildren;
  }
  return cloned;
}


function getCtx(get: () => unknown): AccessCtx {
  const st = get() as { user?: string; effectiveGroup?: string; readFile?: (p:string)=>string|null };
  const user = st.user || 'usuario';
  const group = st.effectiveGroup || 'usuarios';
  const groups: string[] = [];
  try {
    const gf = st.readFile ? st.readFile('/etc/group') : null;
    if (gf) {
      for (const line of gf.split('\n')) {
        if (!line || line.startsWith('#')) continue;
        const parts = line.split(':');
        const name = parts[0];
        const members = (parts[3] ?? '').split(',').map(m=>m.trim()).filter(Boolean);
        if (members.includes(user) || name === group) groups.push(name);
      }
    }
  } catch { /* ignore */ }
  if (!groups.includes(group)) groups.push(group);
  return { user, group, groups };
}

function parentNodeOf(vfs: VFS, path: string): VFSNode | null { return findNode(vfs, dirname(path)); }
function parentWritable(vfs: VFS, path: string, ctx: AccessCtx): boolean { const p = parentNodeOf(vfs, path); return !!p && canWritePerms(p.permissions, ctx); }
function isImmutable(node: VFSNode | null): boolean {
  return !!node?.attributes?.includes('i');
}

export const createFSSlice: StateCreator<FSSlice> = (set, get) => ({
  vfs: loadPersistedVFS() ?? createVFS(),

  resetFS: () => {
    clearPersistedVFS();
    const boot = bootTimeMs();
    set({ vfs: createVFS(boot) });
    const s = get() as unknown as { updateSession?: (p: Record<string, unknown>) => void };
    s.updateSession?.({
      umask: '0022', shellVars: {}, lastExitCode: 0, lastSyncAt: null,
      effectiveGroup: 'usuarios', scheduledShutdown: null,
      printQueue: [], mailboxes: {}, messagesLog: [], mesgEnabled: true, pendingConfirm: null,
      servicesEnabled: { 'sshd.service': true, 'cron.service': true, 'systemd.service': true },
      journalLog: [],
      shellAliases: {}, shellInitDone: false, xtrace: false, bootAt: boot,
      // F5: el reset también restaura montajes, procesos, sesiones y jobs at.
      mounts: DEFAULT_MOUNTS.map((m) => ({ ...m })),
      swaps: DEFAULT_ACTIVE_SWAPS.map((s) => ({ ...s })),
      swapSignatures: [],
      formattedDevices: [],
      sessions: createDefaultSessions(boot),
      atJobs: createDefaultAtJobs(boot),
      processes: createInitialProcesses(boot),
    });
  },

  getNode: (path: string) => findNode(get().vfs, path),

  getNodeResolved: (path: string) => findNodeInternal(get().vfs, path, true),

  setNode: (path: string, node: VFSNode) => {
    const vfs = get().vfs;
    const ok = setNodeInTree(vfs, path, node);
    if (ok) { set({ vfs: { ...vfs } }); persistVFS(vfs); }
    return ok;
  },

  removeNode: (path: string) => {
    const vfs = get().vfs;
    const node = findNode(vfs, path);
    if (node?.attributes?.includes('i') || node?.attributes?.includes('a')) return false;
    const ctx = getCtx(get);
    if (!parentWritable(vfs, path, ctx)) return false;
    const ok = removeNodeFromTree(vfs, path);
    if (ok) { set({ vfs: { ...vfs } }); persistVFS(vfs); }
    return ok;
  },

  createFile: (path: string, content = '') => {
    const vfs = get().vfs;
    const ctx = getCtx(get);
    const existing = findNode(vfs, path);
    if (existing?.type === 'l' && existing.linkTarget) {
      return get().createFile(resolvePath(dirname(path), existing.linkTarget), content);
    }
    if (isImmutable(existing)) return false;
    const now = Date.now();
    if (existing && existing.type === '-') {
      if (!canWritePerms(existing.permissions, ctx)) return false;
      const ok = setNodeInTree(vfs, path, { ...existing, content, mtime: now });
      if (ok) { set({ vfs: { ...vfs } }); persistVFS(vfs); }
      return ok;
    }
    if (!parentWritable(vfs, path, ctx)) return false;
    const umask = (get() as unknown as { umask?: string }).umask ?? '0022';
    const node: VFSNode = {
      name: basename(path),
      type: '-',
      permissions: { owner: ctx.user, group: ctx.group || 'usuarios', mode: applyUmask(0o666, umask) },
      inode: existing?.inode ?? getNextInode(),
      content,
      mtime: now, atime: now, ctime: now,
    };
    const ok = setNodeInTree(vfs, path, node);
    if (ok) { set({ vfs: { ...vfs } }); persistVFS(vfs); }
    return ok;
  },

  createDir: (path: string) => {
    const store = get();
    if (findNode(store.vfs, path)) return true;
    const vfs = store.vfs;
    const ctx = getCtx(get);
    if (!parentWritable(vfs, path, ctx)) return false;
    const umask = (get() as unknown as { umask?: string }).umask ?? '0022';
    const now = Date.now();
    const node: VFSNode = {
      name: basename(path),
      type: 'd',
      permissions: { owner: ctx.user, group: ctx.group || 'usuarios', mode: applyUmask(0o777, umask) },
      inode: getNextInode(),
      children: {},
      mtime: now, atime: now, ctime: now,
    };
    const ok = setNodeInTree(vfs, path, node);
    if (ok) { set({ vfs: { ...vfs } }); persistVFS(vfs); }
    return ok;
  },

  copyNode: (src: string, dest: string) => {
    const vfs = get().vfs;
    const ctx = getCtx(get);
    const source = findNode(vfs, src);
    if (!source) return false;
    const destExisting = findNode(vfs, dest);
    if (isImmutable(destExisting)) return false;
    if (destExisting) {
      if (!canWritePerms(destExisting.permissions, ctx)) return false;
    } else {
      if (!parentWritable(vfs, dest, ctx)) return false;
    }
    const ok = setNodeInTree(vfs, dest, cloneNode(source));
    if (ok) { set({ vfs: { ...vfs } }); persistVFS(vfs); }
    return ok;
  },

  moveNode: (src: string, dest: string) => {
    const vfs = get().vfs;
    const ctx = getCtx(get);
    const source = findNode(vfs, src);
    if (!source) return false;
    if (source.attributes?.includes('i') || source.attributes?.includes('a')) return false;
    if (!parentWritable(vfs, src, ctx)) return false;
    const destExisting = findNode(vfs, dest);
    if (isImmutable(destExisting)) return false;
    if (destExisting) {
      if (!canWritePerms(destExisting.permissions, ctx)) return false;
    } else {
      if (!parentWritable(vfs, dest, ctx)) return false;
    }
    const cloned = cloneNode(source);
    if (!setNodeInTree(vfs, dest, cloned)) return false;
    if (!removeNodeFromTree(vfs, src)) return false;
    set({ vfs: { ...vfs } });
    persistVFS(vfs);
    return true;
  },

  nodeExists: (path: string) => findNode(get().vfs, path) !== null,

  listDir: (path: string) => {
    const node = findNodeInternal(get().vfs, path, true);
    if (!node || node.type !== 'd' || !node.children) return null;
    return Object.keys(node.children).sort();
  },

  readFile: (path: string) => {
    const node = findNodeInternal(get().vfs, path, true);
    if (!node) return null;
    if (node.type === '-') return node.content ?? '';
    if (node.type === 'b' || node.type === 'c' || node.type === 'p' || node.type === 's') return '';
    return null;
  },

  touchNode: (path: string) => {
    const vfs = get().vfs;
    const targetPath = resolveFinalTarget(vfs, path);
    const node = findNode(vfs, targetPath);
    if (!node) return false;
    const now = Date.now();
    const ok = setNodeInTree(vfs, targetPath, { ...node, mtime: now, atime: now });
    if (ok) { set({ vfs: { ...vfs } }); persistVFS(vfs); }
    return ok;
  },
});
