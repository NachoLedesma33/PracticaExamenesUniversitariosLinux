import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { currentProcesses } from '../process-table';
import { formatTable } from '../table';
import { formatClock, formatUptimeShort, uptimeSeconds } from '../../utils/sim-clock';

export const wCmd: CommandHandler = {
  name: 'w',
  execute: (args) => {
    const store = useTerminalStore.getState();
    const sessions = store.sessions ?? [];
    const shown = args.length > 0 ? sessions.filter((s) => s.user === args[0]) : sessions;
    const procs = currentProcesses();

    const userWord = sessions.length === 1 ? 'user' : 'users';
    const header =
      ` ${formatClock(new Date())} up ${formatUptimeShort(uptimeSeconds(store.bootAt))},  ${sessions.length} ${userWord},  load average: 0.15, 0.10, 0.05`;

    const loginAt = (raw: string): string => {
      const m = raw.match(/T?(\d{2}:\d{2})/);
      return m ? m[1]! : raw;
    };
    const whatOf = (user: string, tty: string): string => {
      const bash = procs.find((p) => p.user === user && p.tty === tty && p.cmd === 'bash');
      if (bash) return 'bash';
      const any = procs.find((p) => p.user === user && p.tty === tty);
      return any ? any.cmd : '-';
    };

    const rows = shown.map((s) => [
      s.user,
      s.tty,
      s.host ?? '-',
      loginAt(s.loginAt),
      '0.00s',
      '0.01s',
      '0.00s',
      whatOf(s.user, s.tty),
    ]);

    const table = formatTable(
      [
        { header: 'USER' },
        { header: 'TTY' },
        { header: 'FROM' },
        { header: 'LOGIN@' },
        { header: 'IDLE' },
        { header: 'JCPU' },
        { header: 'PCPU' },
        { header: 'WHAT' },
      ],
      rows,
    );

    return { stdout: `${header}\n${table}\n`, stderr: '', exitCode: 0 };
  },
};
