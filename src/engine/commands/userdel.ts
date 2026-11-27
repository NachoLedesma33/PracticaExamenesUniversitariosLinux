import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';

export const userdel: CommandHandler = {
  name: 'userdel',
  execute: (args, flags = []) => {
    if (args.length === 0) {
      return { stdout: '', stderr: 'userdel: faltan operandos', exitCode: 1 };
    }

    const store = useTerminalStore.getState();
    const removeHome = flags.includes('-r') || flags.includes('--remove');
    const operands = args.filter(a => a !== '-r' && a !== '--remove');
    const username = operands[0];
    if (!username) {
      return { stdout: '', stderr: 'userdel: faltan operandos', exitCode: 1 };
    }

    const passwdNode = store.getNode('/etc/passwd');
    const shadowNode = store.getNode('/etc/shadow');
    if (!passwdNode || !shadowNode) {
      return { stdout: '', stderr: 'userdel: no se puede acceder a /etc/passwd', exitCode: 1 };
    }

    const exists = (passwdNode.content ?? '').split('\n')
      .some(line => line.split(':')[0] === username);
    if (!exists) {
      return { stdout: '', stderr: `userdel: el usuario '${username}' no existe`, exitCode: 1 };
    }

    const rewrite = (path: string, transform: (lines: string[]) => string[]) => {
      const node = store.getNode(path);
      if (!node) return;
      store.setNode(path, { ...node, content: transform((node.content ?? '').split('\n')).join('\n') });
    };

    rewrite('/etc/passwd', lines => lines.filter(line => line.split(':')[0] !== username));
    rewrite('/etc/shadow', lines => lines.filter(line => line.split(':')[0] !== username));
    rewrite('/etc/group', lines => lines.map(line => {
      const parts = line.split(':');
      if (parts.length < 4) return line;
      const members = (parts[3] ?? '').split(',').filter(member => member && member !== username);
      return `${parts.slice(0, 3).join(':')}:${members.join(',')}`;
    }));

    if (removeHome) store.removeNode(`/home/${username}`);

    return { stdout: '', stderr: '', exitCode: 0 };
  },
};
