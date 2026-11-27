import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';

export const passwd: CommandHandler = {
  name: 'passwd',
  execute: (args) => {
    const store = useTerminalStore.getState();
    const username = args[0] ?? store.user;
    const userExists = (store.readFile('/etc/passwd') ?? '')
      .split('\n')
      .some(line => line.split(':')[0] === username);

    if (!userExists) {
      return { stdout: '', stderr: `passwd: usuario '${username}' no existe`, exitCode: 1 };
    }

    const shadowNode = store.getNode('/etc/shadow');
    if (!shadowNode) {
      return { stdout: '', stderr: 'passwd: no se puede acceder a /etc/shadow', exitCode: 1 };
    }

    const lines = (shadowNode.content ?? '').split('\n');
    let updated = false;
    const content = lines.map(line => {
      const parts = line.split(':');
      if (parts[0] !== username) return line;
      parts[1] = '$6$simulado$...';
      updated = true;
      return parts.join(':');
    }).join('\n');

    const finalContent = updated ? content : `${content}${content && !content.endsWith('\n') ? '\n' : ''}${username}:$6$simulado$...:19700:0:99999:7:::\n`;
    store.setNode('/etc/shadow', { ...shadowNode, content: finalContent });

    return {
      stdout: 'passwd: contraseña actualizada correctamente\n',
      stderr: '',
      exitCode: 0,
    };
  },
};
