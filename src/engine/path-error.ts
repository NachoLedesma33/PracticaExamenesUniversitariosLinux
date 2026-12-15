import type { VFSNode } from '../types';
import { resolvePath, dirname } from '../utils';

export type PathErrorKind = 'ENOENT' | 'ENOTDIR';

export const PATH_ERROR_MESSAGES: Record<PathErrorKind, string> = {
  ENOENT: 'No existe el archivo o el directorio',
  ENOTDIR: 'No es un directorio',
};

interface PathLookup {
  getNode: (path: string) => VFSNode | null;
  getNodeResolved?: (path: string) => VFSNode | null;
}

function resolvedOf(lookup: PathLookup, path: string): VFSNode | null {
  return lookup.getNodeResolved ? lookup.getNodeResolved(path) : lookup.getNode(path);
}

/**
 * Clasifica el error de un path ya resuelto (absoluto, normalizado):
 * - null si el nodo existe siguiendo symlinks finales;
 * - ENOTDIR si algún prefijo (o el propio path con trailing slash) no es directorio;
 * - ENOENT en el resto (incluye symlink colgante: el tipo lo da su destino).
 */
export function pathErrorKind(
  lookup: PathLookup,
  resolved: string,
  rawArg?: string,
  depth = 0,
): PathErrorKind | null {
  if (depth > 10) return 'ENOENT';

  const resolvedNode = resolvedOf(lookup, resolved);
  if (resolvedNode) {
    if (rawArg?.endsWith('/') && resolvedNode.type !== 'd') return 'ENOTDIR';
    return null;
  }

  const node = lookup.getNode(resolved);
  if (node?.type === 'l' && node.linkTarget) {
    // Symlink colgante (o en loop): el error es el de su destino (relativo
    // al directorio del enlace, como en el kernel).
    return pathErrorKind(lookup, resolvePath(dirname(resolved), node.linkTarget), undefined, depth + 1) ?? 'ENOENT';
  }

  const parts = resolved.split('/').filter(Boolean);
  let prefix = '';
  for (let i = 0; i < parts.length - 1; i++) {
    prefix += '/' + parts[i];
    const prefixNode = resolvedOf(lookup, prefix);
    if (prefixNode) {
      if (prefixNode.type !== 'd') return 'ENOTDIR';
      continue;
    }
    // Prefijo inexistente o symlink colgante como prefijo.
    return 'ENOENT';
  }
  return 'ENOENT';
}
