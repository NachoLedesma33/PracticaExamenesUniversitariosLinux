import type { CommandHandler } from '../../types';

const OUTPUT = '[1]+ find / -name *.txt &\n';

export const bg: CommandHandler = {
  name: 'bg',
  execute: (args, flags = []) => {
    const unknownFlag = flags[0];
    if (unknownFlag) {
      return { stdout: '', stderr: `bg: opción desconocida '${unknownFlag}'`, exitCode: 1 };
    }

    const job = args[0];
    if (job && job !== '%1' && job !== '1') {
      return { stdout: '', stderr: `bg: trabajo inexistente '${job}'`, exitCode: 1 };
    }

    return { stdout: OUTPUT, stderr: '', exitCode: 0 };
  },
};
