import type { CommandHandler } from '../../types';

const COMMAND = 'find / -name *.txt';
const SHORT = `[1]+ Stopped        ${COMMAND}\n`;
const LONG = `[1]+  456 Stopped        ${COMMAND}\n`;

export const jobs: CommandHandler = {
  name: 'jobs',
  execute: (args, flags = []) => {
    const unknownFlag = flags.find(flag => flag !== '-l');
    if (unknownFlag) {
      return { stdout: '', stderr: `jobs: opción desconocida '${unknownFlag}'`, exitCode: 1 };
    }

    const job = args[0];
    if (job && job !== '%1' && job !== '1') {
      return { stdout: '', stderr: `jobs: trabajo inexistente '${job}'`, exitCode: 1 };
    }

    return { stdout: flags.includes('-l') ? LONG : SHORT, stderr: '', exitCode: 0 };
  },
};
