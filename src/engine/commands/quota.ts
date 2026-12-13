import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';

export const quota: CommandHandler = {
  name: 'quota',
  execute: (args, flags) => {
    const store = useTerminalStore.getState() as any;
    const userArg = args.find((a) => !a.startsWith('/'));
    const username = flags.includes('-u') && userArg ? userArg : (store.user || 'usuario');
    if (flags.includes('-v') || flags.includes('--verbose')) {
      return {
        stdout: `Disc quotas for user ${username} (uid 1000):\nFilesystem   blocks   quota   limit   grace   files   quota   limit   grace\n/dev/sda2       120    1000    1200              15      50      60\n`,
        stderr: '', exitCode: 0,
      };
    }
    return {
      stdout: `Disc quotas for user ${username} (uid 1000):\nFilesystem   blocks   quota   limit   grace   files   quota   limit   grace\n/dev/sda2       120    1000    1200              15      50      60\n`,
      stderr: '', exitCode: 0,
    };
  },
};
