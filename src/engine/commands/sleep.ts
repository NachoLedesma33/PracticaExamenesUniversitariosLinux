import type { CommandHandler } from '../../types';

/** `sleep N`: no bloquea (simulación); útil con `&` en scripts. */
export const sleep: CommandHandler = {
  name: 'sleep',
  execute: (args) => {
    const val = args[0];
    if (val === undefined || !/^\d+(\.\d+)?[smhd]?$/.test(val)) {
      return { stdout: '', stderr: 'sleep: falta o es inválido el intervalo de tiempo', exitCode: 1 };
    }
    return { stdout: '', stderr: '', exitCode: 0 };
  },
};
