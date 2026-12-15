import type { CommandHandler } from '../../types';
import { currentProcesses, saveProcesses } from '../process-table';

const MIN_NI = -20;
const MAX_NI = 19;

export const renice: CommandHandler = {
  name: 'renice',
  execute: (args, flags = []) => {
    const numericFlag = flags.find((f) => /^[+-]?\d+$/.test(f));
    const shifted = numericFlag ? [numericFlag, ...args] : args;
    const niRaw = shifted[0];
    const pid = shifted[1];

    if (!niRaw || !/^[+-]?\d+$/.test(niRaw)) {
      return { stdout: '', stderr: `renice: NI inválido '${niRaw ?? ''}'`, exitCode: 1 };
    }

    const ni = parseInt(niRaw, 10);
    if (ni < MIN_NI || ni > MAX_NI) {
      return { stdout: '', stderr: `renice: NI fuera de rango (${MIN_NI}..${MAX_NI}): '${ni}'`, exitCode: 1 };
    }

    if (!pid || !/^\d+$/.test(pid) || Number(pid) <= 0) {
      return { stdout: '', stderr: `renice: PID inválido '${pid ?? ''}'`, exitCode: 1 };
    }

    const procs = currentProcesses();
    const target = procs.find((p) => p.pid === Number(pid));
    if (!target) {
      return { stdout: '', stderr: `renice: ${pid}: No such process`, exitCode: 1 };
    }

    saveProcesses(procs.map((p) => (p.pid === target.pid ? { ...p, nice: ni } : p)));

    return {
      stdout: `${pid} (process ID) old priority ${target.nice}, new priority ${ni}\n`,
      stderr: '',
      exitCode: 0,
    };
  },
};
