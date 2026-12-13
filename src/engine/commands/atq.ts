import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';

export const atq: CommandHandler = {
  name: 'atq',
  execute: (args, flags = []) => {
    if (args.length > 0) {
      return { stdout: '', stderr: `atq: argumento desconocido '${args[0]}'`, exitCode: 1 };
    }
    const unknown = flags.find((f) => f !== '-V' && f !== '--version');
    if (unknown) {
      return { stdout: '', stderr: `atq: opción desconocida '${unknown}'`, exitCode: 1 };
    }
    const store = useTerminalStore.getState() as any;
    const jobs: any[] = store.atJobs ?? [];
    const lines = jobs.map((j) => `${j.id}\t${j.time} ${j.user}`);
    return { stdout: lines.join('\n') + (lines.length ? '\n' : ''), stderr: '', exitCode: 0 };
  },
};
