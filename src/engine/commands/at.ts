import type { CommandHandler } from '../../types';

const DATE = 'Wed Jun 10';
const YEAR = '2026';
const LISTED_TIME = '14:30';

export const at: CommandHandler = {
  name: 'at',
  execute: (args, flags = []) => {
    if (flags.includes('-l')) {
      return { stdout: `1\t${DATE} ${LISTED_TIME}:00 ${YEAR} usuario\n`, stderr: '', exitCode: 0 };
    }

    if (flags.includes('-d')) {
      const job = args[0];
      if (job !== '1') {
        return { stdout: '', stderr: `at: trabajo inexistente '${job ?? ''}'`, exitCode: 1 };
      }
      return { stdout: 'job 1 eliminado\n', stderr: '', exitCode: 0 };
    }

    const unknownFlag = flags[0];
    if (unknownFlag) {
      return { stdout: '', stderr: `at: opción desconocida '${unknownFlag}'`, exitCode: 1 };
    }

    const time = args[0] === 'now' ? LISTED_TIME : args[0];
    if (!time || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
      return { stdout: '', stderr: `at: hora inválida '${time ?? ''}'`, exitCode: 1 };
    }

    return {
      stdout: `warning: commands will be executed using /bin/sh\njob 1 at ${DATE} ${time}:00 ${YEAR}\n`,
      stderr: '',
      exitCode: 0,
    };
  },
};
