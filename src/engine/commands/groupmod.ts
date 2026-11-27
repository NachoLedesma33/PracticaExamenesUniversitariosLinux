import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';

export const groupmod: CommandHandler = {
  name: 'groupmod',
  execute: (args, flags = []) => {
    if (args.length === 0) {
      return { stdout: '', stderr: 'groupmod: faltan operandos', exitCode: 1 };
    }

    const store = useTerminalStore.getState();
    const node = store.getNode('/etc/group');
    if (!node) {
      return { stdout: '', stderr: 'groupmod: no se puede acceder a /etc/group', exitCode: 1 };
    }

    const operands = [...args];
    let newName: string | undefined;
    let gid: number | undefined;
    for (const flag of flags) {
      if (/^--name=/.test(flag)) newName = flag.slice(7);
      else if (/^-n=.+/.test(flag)) newName = flag.slice(3);
      else if (flag === '-n' || flag === '--name') newName = operands.shift();
      else if (/^--gid=/.test(flag)) gid = parseInt(flag.slice(6), 10);
      else if (/^-g\d+$/.test(flag)) gid = parseInt(flag.slice(2), 10);
      else if (flag === '-g' || flag === '--gid') gid = parseInt(operands.shift() ?? '', 10);
    }

    const name = operands.shift();
    if (!name) {
      return { stdout: '', stderr: 'groupmod: faltan operandos', exitCode: 1 };
    }

    const lines = (node.content ?? '').split('\n');
    const index = lines.findIndex(line => line.split(':')[0] === name);
    if (index < 0) {
      return { stdout: '', stderr: `groupmod: el grupo '${name}' no existe`, exitCode: 1 };
    }

    if (newName && newName !== name && lines.some(line => line.split(':')[0] === newName)) {
      return { stdout: '', stderr: `groupmod: el grupo '${newName}' ya existe`, exitCode: 1 };
    }

    if (gid !== undefined && !Number.isFinite(gid)) {
      return { stdout: '', stderr: `groupmod: GID inválido '${gid}'`, exitCode: 1 };
    }

    const parts = lines[index].split(':');
    if (newName) parts[0] = newName;
    if (gid !== undefined) parts[2] = String(gid);
    lines[index] = parts.join(':');
    store.setNode('/etc/group', { ...node, content: lines.join('\n') });

    return { stdout: '', stderr: '', exitCode: 0 };
  },
};
