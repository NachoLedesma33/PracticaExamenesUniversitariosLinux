import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';

export const chsh: CommandHandler = {
  name: 'chsh',
  execute: (args, flags = []) => {
    const store = useTerminalStore.getState();

    if (flags.includes('-l') || flags.includes('--list-shells')) {
      const shells = store.readFile('/etc/shells');
      return { stdout: shells ? (shells.endsWith('\n') ? shells : shells + '\n') : '/bin/sh\n/bin/bash\n/bin/dash\n', stderr: '', exitCode: 0 };
    }

    const rest = [...args];
    let shell: string | undefined;
    if (flags.includes('-s') || flags.includes('--shell')) {
      shell = rest.shift();
    }
    const sFlag = flags.find((f) => /^-s\/.+/.test(f));
    if (!shell && sFlag) shell = sFlag.slice(2);
    if (!shell) return { stdout: '', stderr: 'chsh: falta el shell (use -s shell)', exitCode: 1 };

    // Una shell válida debe estar listada en /etc/shells (salvo root, como en GNU).
    const shellsContent = store.readFile('/etc/shells');
    if (shellsContent && store.user !== 'root') {
      const shells = shellsContent.split('\n').map((l) => l.trim()).filter(Boolean);
      if (!shells.includes(shell)) {
        return { stdout: '', stderr: `chsh: el shell '${shell}' no está en /etc/shells`, exitCode: 1 };
      }
    }

    const username = rest[0] ?? store.user;
    const node = store.getNode('/etc/passwd');
    if (!node) return { stdout: '', stderr: 'chsh: no se puede acceder a /etc/passwd', exitCode: 1 };
    let found = false;
    const content = (node.content ?? '').split('\n').map((line: string) => {
      const parts = line.split(':');
      if (parts[0] !== username) return line;
      found = true;
      parts[6] = shell!;
      return parts.join(':');
    }).join('\n');
    if (!found) return { stdout: '', stderr: `chsh: el usuario '${username}' no existe`, exitCode: 1 };
    store.setNode('/etc/passwd', { ...node, content });
    return { stdout: '', stderr: '', exitCode: 0 };
  },
};
