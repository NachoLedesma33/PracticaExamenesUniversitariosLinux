import type { CommandHandler } from '../../types';

const LIST = '# Crontab del usuario\n30 18 * 5 3 ps\n*/30 * 20 * * ps\n40 8 1-5 * * ps\n45 18 */3 8,10,12 * ps\n';

export const cron: CommandHandler = {
  name: 'cron',
  execute: (args, flags = []) => {
    if (args.length > 0) {
      return { stdout: '', stderr: `cron: argumento desconocido '${args[0]}'`, exitCode: 1 };
    }

    if (flags.length > 1 || flags.some(flag => flag !== '-f' && flag !== '-l')) {
      const unknown = flags.find(flag => flag !== '-f' && flag !== '-l') ?? flags[1] ?? '';
      return { stdout: '', stderr: `cron: opción desconocida '${unknown}'`, exitCode: 1 };
    }

    if (flags.includes('-l')) {
      return { stdout: LIST, stderr: '', exitCode: 0 };
    }
    if (flags.includes('-f')) {
      return { stdout: 'cron: ejecutando en primer plano (5 tareas)\n', stderr: '', exitCode: 0 };
    }
    return { stdout: 'cron: daemon iniciado (5 tareas)\n', stderr: '', exitCode: 0 };
  },
};
