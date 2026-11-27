import type { CommandHandler } from '../../types';

export const atrm: CommandHandler = {
  name: 'atrm',
  execute: (args, flags = []) => {
    if (flags.length > 0) {
      return { stdout: '', stderr: `atrm: opción desconocida '${flags[0]}'`, exitCode: 1 };
    }

    const job = args[0];
    if (!job) {
      return { stdout: '', stderr: 'atrm: se esperaba id de trabajo', exitCode: 1 };
    }
    if (job !== '1') {
      return { stdout: '', stderr: `atrm: trabajo inexistente '${job}'`, exitCode: 1 };
    }

    return { stdout: 'job 1 eliminado\n', stderr: '', exitCode: 0 };
  },
};
