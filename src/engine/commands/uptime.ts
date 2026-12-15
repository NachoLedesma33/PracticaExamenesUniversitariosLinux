import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { formatClock, formatUptimeShort, uptimeSeconds } from '../../utils/sim-clock';

export const uptime: CommandHandler = {
  name: 'uptime',
  execute: (args, flags = []) => {
    if (args.length > 0) {
      return { stdout: '', stderr: `uptime: argumento desconocido '${args[0]}'`, exitCode: 1 };
    }

    if (flags.length > 1 || flags.some(flag => flag !== '-p')) {
      const unknown = flags.find(flag => flag !== '-p') ?? flags[1] ?? '';
      return { stdout: '', stderr: `uptime: opción desconocida '${unknown}'`, exitCode: 1 };
    }

    const store = useTerminalStore.getState();
    const dur = formatUptimeShort(uptimeSeconds(store.bootAt));
    const stdout = flags.includes('-p')
      ? `up ${dur}\n`
      : `${formatClock(new Date())} up ${dur},  1 user,  load average: 0.15, 0.10, 0.05\n`;
    return { stdout, stderr: '', exitCode: 0 };
  },
};
