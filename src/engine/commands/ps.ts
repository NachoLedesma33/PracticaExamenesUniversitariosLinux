import type { CommandHandler } from '../../types';

const LONG = 'F S   UID   PID  PPID  C PRI  NI  ADDR SZ  WCHAN  TTY          TIME CMD\n0 S  1000  1234     1  0  80   0  -   512 -      pts/0    00:00:01 bash\n0 R  1000  2345  1234  0  80   0  -   256 -      pts/0    00:00:00 ps\n';
const FULL = 'USER       PID  PPID  %CPU %MEM    STIME TTY          TIME CMD\nroot         1     0  0.0  0.1   Jun09 ?        00:00:05 init\nusuario   1234     1  0.0  0.7   Jun09 pts/0    00:00:01 bash\nusuario   2345  1234  0.0  0.3   Jun09 pts/0    00:00:00 ps -aef\n';
const SHORT = '  PID TTY          TIME CMD\n 1234 pts/0    00:00:01 bash\n 2345 pts/0    00:00:00 ps\n';

export const ps: CommandHandler = {
  name: 'ps',
  execute: (args, flags = []) => {
    if (flags.includes('-l')) {
      return { stdout: LONG, stderr: '', exitCode: 0 };
    }
    if ((flags.includes('-e') && flags.includes('-f')) || args.includes('aux')) {
      return { stdout: FULL, stderr: '', exitCode: 0 };
    }
    return { stdout: SHORT, stderr: '', exitCode: 0 };
  },
};
