import type { CommandHandler } from '../../types';

const OUTPUT = 'find / -name *.txt\n';

export const fg: CommandHandler = {
  name: 'fg',
  execute: (args, flags = []) => {
    const unknownFlag = flags[0];
    if (unknownFlag) {
      return { stdout: '', stderr: `fg: opción desconocida '${unknownFlag}'`, exitCode: 1 };
    }

    const job = args[0];
    if (job && job !== '%1' && job !== '1') {
      return { stdout: '', stderr: `fg: trabajo inexistente '${job}'`, exitCode: 1 };
    }

    return { stdout: OUTPUT, stderr: '', exitCode: 0 };
  },
};
