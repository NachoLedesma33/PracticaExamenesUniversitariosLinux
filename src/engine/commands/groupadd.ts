import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';

export const groupadd: CommandHandler = {
  name: 'groupadd',
  execute: (args, flags = []) => {
    if (args.length === 0) {
      return { stdout: '', stderr: 'groupadd: faltan operandos', exitCode: 1 };
    }

    const store = useTerminalStore.getState();
    const node = store.getNode('/etc/group');
    if (!node) {
      return { stdout: '', stderr: 'groupadd: no se puede acceder a /etc/group', exitCode: 1 };
    }

    const operands = [...args];
    let gid: number | undefined;
    for (const flag of flags) {
      if (/^--gid=/.test(flag)) gid = parseInt(flag.slice(6), 10);
      else if (/^-g\d+$/.test(flag)) gid = parseInt(flag.slice(2), 10);
      else if (flag === '-g' || flag === '--gid') gid = parseInt(operands.shift() ?? '', 10);
    }

    const name = operands.shift();
    if (!name) {
      return { stdout: '', stderr: 'groupadd: faltan operandos', exitCode: 1 };
    }

    const lines = (node.content ?? '').split('\n');
    if (lines.some(line => line.split(':')[0] === name)) {
      return { stdout: '', stderr: `groupadd: el grupo '${name}' ya existe`, exitCode: 1 };
    }

    if (gid !== undefined && !Number.isFinite(gid)) {
      return { stdout: '', stderr: `groupadd: GID inválido '${gid}'`, exitCode: 1 };
    }

    const resolvedGid = gid ?? Math.max(0, ...lines
      .map(line => parseInt(line.split(':')[2], 10))
      .filter(value => Number.isFinite(value))) + 1;
    const current = node.content ?? '';
    const content = `${current}${current && !current.endsWith('\n') ? '\n' : ''}${name}:x:${resolvedGid}:\n`;
    store.setNode('/etc/group', { ...node, content });

    return { stdout: '', stderr: '', exitCode: 0 };
  },
};
