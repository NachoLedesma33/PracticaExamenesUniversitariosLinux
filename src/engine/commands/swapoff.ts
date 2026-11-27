import type { CommandHandler } from '../../types';

export const swapoff: CommandHandler = {
  name: 'swapoff',
  execute: (args, flags = []) => {
    if (flags.length > 0) {
      return { stdout: '', stderr: `swapoff: opción desconocida '${flags[0]}'`, exitCode: 1 };
    }

    const device = args[0];
    if (!device) {
      return { stdout: '', stderr: 'swapoff: se esperaba dispositivo', exitCode: 1 };
    }

    return { stdout: `swapoff: ${device} desactivado\n`, stderr: '', exitCode: 0 };
  },
};
