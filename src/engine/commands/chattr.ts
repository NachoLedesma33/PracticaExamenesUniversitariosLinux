import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';

export const chattr: CommandHandler = {
  name: 'chattr',
  execute: (args, flags) => {
    const store = useTerminalStore.getState() as any;
    const recursive = flags.includes('-R') || flags.includes('-r');

    const ops: { sign: string; attrs: string }[] = [];
    const files: string[] = [];
    for (const f of flags) {
      const m = f.match(/^-([ia]+)$/);
      if (m) ops.push({ sign: '-', attrs: m[1] });
    }
    for (const a of args) {
      const m = a.match(/^([+\-=])([ia]+)$/);
      if (m) ops.push({ sign: m[1], attrs: m[2] });
      else files.push(a);
    }
    if (ops.length === 0 || files.length === 0) {
      return { stdout: '', stderr: 'chattr: uso: chattr [+/-][ia] archivo', exitCode: 1 };
    }

    const apply = (path: string): boolean => {
      const node = store.getNode(path);
      if (!node) return false;
      let attrs = [...(node.attributes ?? [])];
      for (const op of ops) {
        if (op.sign === '+') attrs = [...new Set([...attrs, ...op.attrs.split('')])];
        else if (op.sign === '-') attrs = attrs.filter((x) => !op.attrs.includes(x));
        else attrs = op.attrs.split('');
      }
      return store.setNode(path, { ...node, attributes: attrs });
    };

    for (const f of files) {
      const resolved = resolvePath(store.cwd, f);
      const node = store.getNode(resolved);
      if (!node) return { stdout: '', stderr: `chattr: ${f}: No existe el archivo o el directorio`, exitCode: 1 };
      if (!apply(resolved)) return { stdout: '', stderr: `chattr: no se pudo aplicar a '${f}'`, exitCode: 1 };
      if (recursive && node.type === 'd') {
        const walk = (dir: string) => {
          for (const e of store.listDir(dir) ?? []) {
            const childPath = `${dir === '/' ? '' : dir}/${e}`;
            apply(childPath);
            const child = store.getNode(childPath);
            if (child?.type === 'd') walk(childPath);
          }
        };
        walk(resolved);
      }
    }
    return { stdout: '', stderr: '', exitCode: 0 };
  },
};
