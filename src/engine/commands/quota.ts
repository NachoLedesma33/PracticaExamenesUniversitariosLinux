import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';

export const quota: CommandHandler = {
  name: 'quota',
  execute: (args, flags) => {
    const store = useTerminalStore.getState();
    const userArg = args.find((a) => !a.startsWith('/'));
    const username = userArg ?? (store.user || 'usuario');

    // F7: el usuario pedido debe existir en /etc/passwd.
    const passwd = store.readFile('/etc/passwd') ?? '';
    const entry = passwd.split('\n')
      .map((line) => line.split(':'))
      .find((parts) => parts[0] === username);
    if (!entry) {
      return { stdout: '', stderr: `quota: usuario ${username}: No existe`, exitCode: 1 };
    }
    const uid = entry[2] && /^\d+$/.test(entry[2]) ? entry[2] : '1000';
    void flags;
    return {
      stdout: `Disc quotas for user ${username} (uid ${uid}):\nFilesystem   blocks   quota   limit   grace   files   quota   limit   grace\n/dev/sda2       120    1000    1200              15      50      60\n`,
      stderr: '', exitCode: 0,
    };
  },
};
