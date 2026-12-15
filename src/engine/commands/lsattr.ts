import type { CommandHandler, VFSNode } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';

export function formatAttrs(node: VFSNode): string {
  const chars = new Array(19).fill('-');
  const attrs = node.attributes ?? [];
  if (attrs.includes('a')) chars[1] = 'a';
  if (attrs.includes('i')) chars[4] = 'i';
  chars[14] = 'e';
  return chars.join('');
}

export const lsattr: CommandHandler = {
  name: 'lsattr',
  execute: (args, flags) => {
    const store = useTerminalStore.getState();
    const recursive = flags.includes('-R') || flags.includes('-r');
    const lines: string[] = [];

    // Sin argumentos lista las entradas del directorio actual (como GNU lsattr).
    if (args.length === 0) {
      for (const e of store.listDir(store.cwd) ?? []) {
        const child = store.getNode(store.cwd === '/' ? `/${e}` : `${store.cwd}/${e}`);
        if (child) lines.push(`${formatAttrs(child)} ${e}`);
      }
      return { stdout: lines.join('\n') + (lines.length ? '\n' : ''), stderr: '', exitCode: 0 };
    }

    const targets = args;

    const emit = (absPath: string, displayPath: string, node: VFSNode) => {
      lines.push(`${formatAttrs(node)} ${displayPath}`);
      if (recursive && node.type === 'd') {
        for (const e of store.listDir(absPath) ?? []) {
          const childAbs = absPath === '/' ? `/${e}` : `${absPath}/${e}`;
          const child = store.getNode(childAbs);
          if (child) emit(childAbs, displayPath === '/' ? `/${e}` : `${displayPath}/${e}`, child);
        }
      }
    };

    for (const t of targets) {
      const resolved = resolvePath(store.cwd, t);
      const node = store.getNode(resolved);
      if (!node) return { stdout: lines.join('\n') + (lines.length ? '\n' : ''), stderr: `lsattr: ${t}: No existe el archivo o el directorio`, exitCode: 1 };
      emit(resolved, t.startsWith('/') || t.startsWith('.') ? resolved : t, node);
    }
    return { stdout: lines.join('\n') + '\n', stderr: '', exitCode: 0 };
  },
};
