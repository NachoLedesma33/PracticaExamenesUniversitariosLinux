import type { CommandHandler } from '../../types';

export const atq: CommandHandler = {
  name: 'atq',
  execute: (args, flags = []) => {
    if (args.length > 0) {
      return { stdout: '', stderr: `atq: argumento desconocido '${args[0]}'`, exitCode: 1 };
    }
    if (flags.length > 0) {
      return { stdout: '', stderr: `atq: opción desconocida '${flags[0]}'`, exitCode: 1 };
    }

    return { stdout: '1\tWed Jun 10 14:30:00 2026 usuario\n', stderr: '', exitCode: 0 };
  },
};
