import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { currentProcesses, type ProcRow } from '../process-table';

/** Jobs del shell simulado: procesos stopped (STAT T) del usuario actual. */
export function stoppedJobs(user: string): ProcRow[] {
  return currentProcesses().filter((p) => p.user === user && p.stat.startsWith('T'));
}

export function resolveJob(spec: string | undefined, user: string): { n: number; proc: ProcRow } | null {
  const jobs = stoppedJobs(user);
  if (jobs.length === 0) return null;
  if (!spec) return { n: 1, proc: jobs[0] };
  const m = spec.match(/^%?(\d+)$/);
  if (!m) return null;
  const n = Number(m[1]);
  const proc = jobs[n - 1];
  return proc ? { n, proc } : null;
}

export const jobs: CommandHandler = {
  name: 'jobs',
  execute: (args, flags = []) => {
    const unknownFlag = flags.find(flag => flag !== '-l');
    if (unknownFlag) {
      return { stdout: '', stderr: `jobs: opción desconocida '${unknownFlag}'`, exitCode: 1 };
    }

    const user = useTerminalStore.getState().user;
    const list = stoppedJobs(user);
    const spec = args[0];
    if (spec && !resolveJob(spec, user)) {
      return { stdout: '', stderr: `jobs: trabajo inexistente '${spec}'`, exitCode: 1 };
    }

    const shown = spec ? list.filter((_p, i) => resolveJob(spec, user)?.n === i + 1) : list;
    const lines = shown.map((p, i) => {
      const n = list.indexOf(p) + 1;
      const marker = n === 1 ? '+' : ' ';
      const pidPart = flags.includes('-l') ? `  ${p.pid}` : '';
      void i;
      return `[${n}]${marker}${pidPart} Stopped        ${p.cmd}`;
    });
    return { stdout: lines.join('\n') + (lines.length ? '\n' : ''), stderr: '', exitCode: 0 };
  },
};
