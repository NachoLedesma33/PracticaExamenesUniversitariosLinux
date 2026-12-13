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
    const store = useTerminalStore.getState() as any;
    const targets = args.length > 0 ? args : [store.cwd];
    const recursive = flags.includes('-R') || flags.includes('-r');
    const lines: string[] = [];

    const emit = (path: string, node: VFSNode) => {
      lines.push(`${formatAttrs(node)} ${path}`);
      if (recursive && node.type === 'd') {
        for (const e of store.listDir(path) ?? []) {
          const child = store.getNode(`${path === '/' ? '' : path}/${e}`);
          if (child) emit(`${path === '/' ? '' : path}/${e}`, child);
        }
      }
    };

    for (const t of targets) {
      const resolved = resolvePath(store.cwd, t);
      const node = store.getNode(resolved);
      if (!node) return { stdout: lines.join('\n') + (lines.length ? '\n' : ''), stderr: `lsattr: ${t}: No existe el archivo o el directorio`, exitCode: 1 };
      emit(t.startsWith('/') || t.startsWith('.') ? resolved : t, node);
    }
    return { stdout: lines.join('\n') + '\n', stderr: '', exitCode: 0 };
  },
};
