import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';

export const finger: CommandHandler = {
  name: 'finger',
  execute: (args) => {
    const store = useTerminalStore.getState() as any;
    const username = args[0] ?? store.user;
    const passwd = (store.readFile('/etc/passwd') ?? '').split('\n').find((l: string) => l.split(':')[0] === username);
    if (!passwd) {
      return { stdout: '', stderr: `finger: ${username}: no such user`, exitCode: 1 };
    }
    const parts = passwd.split(':');
    const gecos = parts[4] || username;
    const home = parts[5] || `/home/${username}`;
    const shell = parts[6] || '/bin/bash';
    const session = (store.sessions ?? []).find((s: any) => s.user === username);
    const loginInfo = session ? `Login: ${session.tty}  desde ${session.loginAt}` : 'Login: (sin sesión iniciada)';
    return {
      stdout: `Login: ${username}\t\t\tNombre: ${gecos}\n${loginInfo}\nHome: ${home}\nShell: ${shell}\n`,
      stderr: '', exitCode: 0,
    };
  },
};
