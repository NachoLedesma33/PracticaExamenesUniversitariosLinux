import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { currentProcesses, saveProcesses } from '../process-table';
import { resolveJob } from './jobs';

export const bg: CommandHandler = {
  name: 'bg',
  execute: (args, flags = []) => {
    const unknownFlag = flags[0];
    if (unknownFlag) {
      return { stdout: '', stderr: `bg: opción desconocida '${unknownFlag}'`, exitCode: 1 };
    }

    const user = useTerminalStore.getState().user;
    const spec = args[0];
    const resolved = resolveJob(spec, user);
    if (!resolved) {
      return { stdout: '', stderr: `bg: trabajo inexistente '${spec ?? '%1'}'`, exitCode: 1 };
    }

    saveProcesses(currentProcesses().map((p) =>
      (p.pid === resolved.proc.pid ? { ...p, stat: 'S' + p.stat.slice(1) } : p)));

    return { stdout: `[${resolved.n}]+ ${resolved.proc.cmd} &\n`, stderr: '', exitCode: 0 };
  },
};
