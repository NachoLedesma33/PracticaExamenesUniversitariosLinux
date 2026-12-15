import type { CommandHandler } from '../../types';

/** `sleep N...`: no bloquea (simulación); cada intervalo debe ser válido. */
export const sleep: CommandHandler = {
  name: 'sleep',
  execute: (args) => {
    if (args.length === 0) {
      return { stdout: '', stderr: 'sleep: falta el intervalo de tiempo', exitCode: 1 };
    }
    for (const val of args) {
      if (!/^\d+(\.\d+)?[smhd]?$/.test(val)) {
        return { stdout: '', stderr: `sleep: intervalo de tiempo inválido '${val}'`, exitCode: 1 };
      }
    }
    return { stdout: '', stderr: '', exitCode: 0 };
  },
};
