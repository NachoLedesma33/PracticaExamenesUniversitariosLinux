import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';

export const atrm: CommandHandler = {
  name: 'atrm',
  execute: (args, flags = []) => {
    if (flags.length > 0) {
      return { stdout: '', stderr: `atrm: opción desconocida '${flags[0]}'`, exitCode: 1 };
    }
    const job = args[0];
    if (!job) {
      return { stdout: '', stderr: 'atrm: se esperaba id de trabajo', exitCode: 1 };
    }
    const store = useTerminalStore.getState() as any;
    const jobs: any[] = [...(store.atJobs ?? [])];
    const idx = jobs.findIndex((j) => String(j.id) === job);
    if (idx < 0) {
      return { stdout: '', stderr: `atrm: trabajo inexistente '${job}'`, exitCode: 1 };
    }
    jobs.splice(idx, 1);
    store.updateSession?.({ atJobs: jobs });
    return { stdout: `job ${job} eliminado\n`, stderr: '', exitCode: 0 };
  },
};
