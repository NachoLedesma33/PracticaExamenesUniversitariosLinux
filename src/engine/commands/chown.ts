import type { CommandHandler, VFSNode } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';

export const chown: CommandHandler = {
  name: 'chown',
  execute: (args, flags = []) => {
    if (args.length < 2) {
      return { stdout: '', stderr: 'chown: faltan operandos', exitCode: 1 };
    }

    const store = useTerminalStore.getState();
    const recursive = flags.includes('-R') || flags.includes('--recursive')
      || args.includes('-R') || args.includes('--recursive');
    const operands = args.filter(a => a !== '-R' && a !== '--recursive');
    const ownerGroup = operands[0];
    const files = operands.slice(1);
    if (!ownerGroup || files.length === 0) {
      return { stdout: '', stderr: 'chown: faltan operandos', exitCode: 1 };
    }

    const parts = ownerGroup.split(':');
    const [owner, group] = parts;
    if (!owner || parts.length > 2) {
      return { stdout: '', stderr: `chown: especificación inválida '${ownerGroup}'`, exitCode: 1 };
    }

    const namesIn = (path: string) => new Set(
      (store.readFile(path) ?? '').split('\n')
        .map(line => line.split(':')[0])
        .filter(Boolean)
    );
    if (!namesIn('/etc/passwd').has(owner)) {
      return { stdout: '', stderr: `chown: usuario inválido '${owner}'`, exitCode: 1 };
    }
    if (group && !namesIn('/etc/group').has(group)) {
      return { stdout: '', stderr: `chown: grupo inválido '${group}'`, exitCode: 1 };
    }

    const targets: { path: string; node: VFSNode }[] = [];
    const collect = (path: string, display: string): string | null => {
      const node = store.getNode(path);
      if (!node) {
        return `chown: no se puede acceder a '${display}': No existe el archivo`;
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
      const permissions = { ...node.permissions, owner };
      if (group) permissions.group = group;
      store.setNode(path, { ...node, permissions });
    }

    return { stdout: '', stderr: '', exitCode: 0 };
  },
};
