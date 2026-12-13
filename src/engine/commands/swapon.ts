import type { CommandHandler } from '../../types';

export const swapon: CommandHandler = {
  name: 'swapon',
  execute: (args, flags) => {
    if (flags.includes('-s') || flags.includes('--summary') || flags.includes('--show')) {
      const header = 'NOMBRE      TIPO      TAMAÑO USED PRIO';
      const line = '/dev/sda3     partition   2G  456M  -2';
      return { stdout: `${header}\n${line}\n`, stderr: '', exitCode: 0 };
    }
    void args;
    return { stdout: '', stderr: '', exitCode: 0 };
  },
};
