import type { CommandHandler } from '../../types';

const HEADER = 'warning: commands will be executed using /bin/sh\n';

export const batch: CommandHandler = {
  name: 'batch',
  execute: (args, flags = []) => {
    if (flags.length > 0) {
      return { stdout: '', stderr: `batch: opción desconocida '${flags[0]}'`, exitCode: 1 };
    }

    const command = args.join(' ');
    const stdout = command
      ? `${HEADER}at> ${command}\njob 1 at now\n`
      : `${HEADER}job 1 at now\n`;

    return { stdout, stderr: '', exitCode: 0 };
  },
};
