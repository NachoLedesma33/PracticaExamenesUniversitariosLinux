import type { CommandHandler } from '../../types';

const FULL = '10:30:45 up 1 day,  2:15,  1 user,  load average: 0.15, 0.10, 0.05\n';
const PRETTY = 'up 1 day,  2:15\n';

export const uptime: CommandHandler = {
  name: 'uptime',
  execute: (args, flags = []) => {
    if (args.length > 0) {
      return { stdout: '', stderr: `uptime: argumento desconocido '${args[0]}'`, exitCode: 1 };
    }

    if (flags.length > 1 || flags.some(flag => flag !== '-p')) {
      const unknown = flags.find(flag => flag !== '-p') ?? flags[1] ?? '';
      return { stdout: '', stderr: `uptime: opción desconocida '${unknown}'`, exitCode: 1 };
    }

    return { stdout: flags.includes('-p') ? PRETTY : FULL, stderr: '', exitCode: 0 };
  },
};
