import type { CommandHandler, VFSNode } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';

export const chgrp: CommandHandler = {
  name: 'chgrp',
  execute: (args, flags = []) => {
    if (args.length < 2) {
      return { stdout: '', stderr: 'chgrp: faltan operandos', exitCode: 1 };
    }

    const store = useTerminalStore.getState();
    const recursive = flags.includes('-R') || flags.includes('--recursive')
      || args.includes('-R') || args.includes('--recursive');
    const operands = args.filter(a => a !== '-R' && a !== '--recursive');
    const group = operands[0];
    const files = operands.slice(1);
    if (!group || files.length === 0) {
      return { stdout: '', stderr: 'chgrp: faltan operandos', exitCode: 1 };
    }

    const groups = new Set(
      (store.readFile('/etc/group') ?? '').split('\n')
        .map(line => line.split(':')[0])
        .filter(Boolean)
    );
    if (!groups.has(group)) {
      return { stdout: '', stderr: `chgrp: grupo inválido '${group}'`, exitCode: 1 };
    }

    const targets: { path: string; node: VFSNode }[] = [];
    const collect = (path: string, display: string): string | null => {
      const node = store.getNode(path);
      if (!node) {
        return `chgrp: no se puede acceder a '${display}': No existe el archivo`;
      }
      targets.push({ path, node });
      if (recursive && node.type === 'd') {
        for (const entry of store.listDir(path) ?? []) {
          const err = collect(`${path}/${entry}`, `${display}/${entry}`);
          if (err) return err;
        }
      }
      return null;
    };

    for (const file of files) {
      const err = collect(resolvePath(store.cwd, file), file);
      if (err) return { stdout: '', stderr: err, exitCode: 1 };
    }

    for (const { path, node } of targets) {
      store.setNode(path, { ...node, permissions: { ...node.permissions, group } });
    }

    return { stdout: '', stderr: '', exitCode: 0 };
  },
};
