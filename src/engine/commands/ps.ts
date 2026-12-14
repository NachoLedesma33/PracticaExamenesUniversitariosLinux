import type { CommandHandler } from '../../types';

interface ProcRow { user: string; pid: number; ppid: number; tty: string; time: string; cmd: string; stat: string; cpu: string; mem: string; stime: string; uid: number }

const ROWS: ProcRow[] = [
  { user: 'root', pid: 1, ppid: 0, tty: '?', time: '00:00:05', cmd: 'init', stat: 'Ss', cpu: '0.0', mem: '0.1', stime: 'Jun09', uid: 0 },
  { user: 'root', pid: 812, ppid: 1, tty: '?', time: '00:00:02', cmd: 'sshd', stat: 'Ss', cpu: '0.0', mem: '0.2', stime: 'Jun09', uid: 0 },
  { user: 'root', pid: 900, ppid: 1, tty: '?', time: '00:00:01', cmd: 'cron', stat: 'Ss', cpu: '0.0', mem: '0.1', stime: 'Jun09', uid: 0 },
  { user: 'usuario', pid: 1234, ppid: 1, tty: 'pts/0', time: '00:00:01', cmd: 'bash', stat: 'S', cpu: '0.0', mem: '0.7', stime: 'Jun09', uid: 1000 },
  { user: 'usuario', pid: 2345, ppid: 1234, tty: 'pts/0', time: '00:00:00', cmd: 'ps', stat: 'R', cpu: '0.0', mem: '0.3', stime: 'Jun09', uid: 1000 },
  { user: 'usuario', pid: 2401, ppid: 1234, tty: 'pts/0', time: '00:00:00', cmd: 'vim', stat: 'S', cpu: '0.1', mem: '1.2', stime: 'Jun09', uid: 1000 },
  { user: 'alumno20', pid: 3100, ppid: 1, tty: 'pts/1', time: '00:00:01', cmd: 'bash', stat: 'S', cpu: '0.0', mem: '0.6', stime: 'Jun09', uid: 1001 },
];

export const ps: CommandHandler = {
  name: 'ps',
  execute: (args, flags = []) => {
    const noHeaders = flags.includes('--no-headers');
    const longFmt = flags.includes('-l');
    const auxLike = args.includes('aux') || flags.includes('-a') || flags.includes('-x') || flags.includes('-e') || flags.includes('-f') || flags.includes('-r');
    const userFilterIdx = flags.indexOf('-u');
    let userFilter: string | undefined;
    if (userFilterIdx >= 0) userFilter = args[0];
    const pidFlag = flags.find((f) => /^-p\d+$/.test(f));
    const pidFilter = pidFlag ? pidFlag.slice(2) : (flags.includes('-p') ? args[0] : undefined);
    const ttyIdx = flags.indexOf('-t');
    const ttyFilter = ttyIdx >= 0 ? args.find((a) => a !== userFilter && a !== pidFilter) : undefined;

    let rows = [...ROWS];
    if (flags.includes('-r')) rows = rows.filter((r) => r.stat.startsWith('R'));
    if (userFilter) rows = rows.filter((r) => r.user === userFilter);
    if (pidFilter) rows = rows.filter((r) => String(r.pid) === pidFilter);
    if (ttyFilter) rows = rows.filter((r) => r.tty === ttyFilter);
    if (!auxLike && !userFilter && !pidFilter) {
      rows = rows.filter((r) => r.user === 'usuario' && r.tty === 'pts/0' && (r.cmd === 'bash' || r.cmd === 'ps'));
    }

    const cmdShown = (r: ProcRow, full: boolean): string => {
      if (full && r.cmd === 'ps') {
        if (args.includes('aux')) return 'ps aux';
        if (flags.includes('-a') && flags.includes('-e') && flags.includes('-f')) return 'ps -aef';
        if (flags.includes('-e') && flags.includes('-f')) return 'ps -ef';
        return 'ps';
      }
      return r.cmd;
    };

    const efFmt = flags.includes('-f');
    let header: string;
    let lines: string[];
    if (efFmt) {
      // Formato real de `ps -ef`: UID PID PPID C STIME TTY TIME CMD
      header = 'UID        PID  PPID  C STIME TTY          TIME CMD';
      lines = rows.map((r) => `${r.user.padEnd(10)} ${String(r.pid).padStart(5)} ${String(r.ppid).padStart(4)}  0 ${r.stime} ${r.tty.padEnd(8)}   ${r.time} ${cmdShown(r, true)}`);
    } else if (longFmt) {
      header = 'F S   UID   PID  PPID  C PRI  NI  ADDR SZ  WCHAN  TTY          TIME CMD';
      lines = rows.map((r) => `0 ${r.stat[0]}  ${r.uid}  ${r.pid}  ${r.ppid}  0  80   0  -   512 -      ${r.tty.padEnd(12)} ${r.time} ${cmdShown(r, false)}`);
    } else if (auxLike || userFilter || pidFilter) {
      // Formato real de `ps aux`: USER PID %CPU %MEM VSZ RSS TTY STAT STIME TIME COMMAND
      header = 'USER       PID %CPU %MEM    VSZ   RSS TTY      STAT STIME   TIME COMMAND';
      lines = rows.map((r) => `${r.user.padEnd(10)} ${String(r.pid).padStart(5)} ${r.cpu}  ${r.mem}  51200  2048 ${r.tty.padEnd(8)} ${r.stat.padEnd(4)} ${r.stime} ${r.time} ${cmdShown(r, true)}`);
    } else {
      header = '  PID TTY          TIME CMD';
      lines = rows.map((r) => ` ${String(r.pid).padStart(4)} ${r.tty.padEnd(9)}${r.time} ${cmdShown(r, false)}`);
    }

    const out = noHeaders ? lines.join('\n') + (lines.length ? '\n' : '') : [header, ...lines].join('\n') + '\n';
    // `ps -p <pid>` con pid inexistente: exit 1 (como procps)
    if (pidFilter && rows.length === 0) return { stdout: out, stderr: '', exitCode: 1 };
    return { stdout: out, stderr: '', exitCode: 0 };
  },
};
