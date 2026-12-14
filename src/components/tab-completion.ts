import type { VFS, VFSNode } from '../types';

/** Recorre el árbol VFS (raíz en '/') y devuelve las rutas que empiezan con `prefix`. */
export function getAllVfsPaths(vfs: VFS, prefix: string): string[] {
  const results: string[] = [];
  const searchPrefix = prefix.replace(/\/$/, '');
  const walk = (node: VFSNode, path: string) => {
    if (path.startsWith(searchPrefix) && path !== searchPrefix) {
      results.push(path);
    }
    if (node.type === 'd' && node.children) {
      for (const [name, child] of Object.entries(node.children)) {
        walk(child, path === '/' ? `/${name}` : `${path}/${name}`);
      }
    }
  };
  const root = vfs['/'];
  if (root) walk(root, '/');
  return results.sort();
}

export function findTabCompletion(input: string, vfs: VFS, cwd: string): string | null {
  const parts = input.split(/\s+/);
  const last = parts[parts.length - 1];
  if (!last) return null;

  const isAbsolute = last.startsWith('/');
  const searchBase = isAbsolute ? last : (cwd.endsWith('/') ? cwd + last : cwd + '/' + last);
  const matches = getAllVfsPaths(vfs, searchBase);

  if (matches.length === 0) return null;

  if (matches.length === 1) {
    const completion = matches[0];
    const displayPath = isAbsolute ? completion : completion.slice(cwd.length).replace(/^\//, '');
    parts[parts.length - 1] = displayPath;
    return parts.join(' ') + ' ';
  }

  let commonPrefix = matches[0];
  for (const m of matches.slice(1)) {
    while (!m.startsWith(commonPrefix)) {
      commonPrefix = commonPrefix.slice(0, -1);
    }
  }

  if (commonPrefix.length > searchBase.length) {
    const extra = commonPrefix.slice(searchBase.length);
    parts[parts.length - 1] = last + extra;
    return parts.join(' ');
  }

  return null;
}
