import type { CommandHandler } from '../../types';
import { currentProcesses, type ProcRow } from '../process-table';
import { formatCells, measureWidths, type ColumnSpec } from '../table';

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

    let rows = [...currentProcesses()];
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
    // Cada formato define sus columnas una sola vez: el encabezado y las
    // filas se arman con los mismos anchos (nunca espacios a mano).
    let columns: ColumnSpec[];
    let cells: (string | number)[][];
    let prefix = '';
    if (efFmt) {
      // Formato real de `ps -ef`: UID PID PPID C STIME TTY TIME CMD
      columns = [
        { header: 'UID' }, { header: 'PID', align: 'right' }, { header: 'PPID', align: 'right' },
        { header: 'C', align: 'right' }, { header: 'STIME' }, { header: 'TTY' },
        { header: 'TIME' }, { header: 'CMD' },
      ];
      cells = rows.map((r) => [r.user, r.pid, r.ppid, 0, r.stime, r.tty, r.time, cmdShown(r, true)]);
    } else if (longFmt) {
      columns = [
        { header: 'F', align: 'right' }, { header: 'S' }, { header: 'UID', align: 'right' },
        { header: 'PID', align: 'right' }, { header: 'PPID', align: 'right' }, { header: 'C', align: 'right' },
        { header: 'PRI', align: 'right' }, { header: 'NI', align: 'right' }, { header: 'ADDR' },
        { header: 'SZ', align: 'right' }, { header: 'WCHAN' }, { header: 'TTY' },
        { header: 'TIME' }, { header: 'CMD' },
      ];
      cells = rows.map((r) => [0, r.stat[0] ?? 'S', r.uid, r.pid, r.ppid, 0, 80 + r.nice, r.nice, '-', 512, '-', r.tty, r.time, cmdShown(r, false)]);
    } else if (auxLike || userFilter || pidFilter) {
      // Formato real de `ps aux`: USER PID %CPU %MEM VSZ RSS TTY STAT STIME TIME COMMAND
      columns = [
        { header: 'USER' }, { header: 'PID', align: 'right' }, { header: '%CPU', align: 'right' },
        { header: '%MEM', align: 'right' }, { header: 'VSZ', align: 'right' }, { header: 'RSS', align: 'right' },
        { header: 'TTY' }, { header: 'STAT' }, { header: 'STIME' }, { header: 'TIME' }, { header: 'COMMAND' },
      ];
      cells = rows.map((r) => [r.user, r.pid, r.cpu, r.mem, 51200, 2048, r.tty, r.stat, r.stime, r.time, cmdShown(r, true)]);
    } else {
      columns = [
        { header: 'PID', align: 'right' }, { header: 'TTY' }, { header: 'TIME' }, { header: 'CMD' },
      ];
      cells = rows.map((r) => [r.pid, r.tty, r.time, cmdShown(r, false)]);
      prefix = ' ';
    }
    const widths = measureWidths(columns, cells);
    const header = (prefix + formatCells(columns.map((c) => c.header), widths, columns)).trimEnd();
    const lines = cells.map((row) => (prefix + formatCells(row, widths, columns)).trimEnd());

    const out = noHeaders ? lines.join('\n') + (lines.length ? '\n' : '') : [header, ...lines].join('\n') + '\n';
    // `ps -p <pid>` con pid inexistente: exit 1 (como procps)
    if (pidFilter && rows.length === 0) return { stdout: out, stderr: '', exitCode: 1 };
    return { stdout: out, stderr: '', exitCode: 0 };
  },
};
