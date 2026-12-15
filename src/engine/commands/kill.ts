import type { CommandHandler } from '../../types';
import { currentProcesses, saveProcesses, type ProcRow } from '../process-table';

const TERMINATING = new Set([1, 2, 9, 15]);

const SIGNALS: Record<number, string> = {
  1: 'SIGHUP',
  2: 'SIGINT',
  9: 'SIGKILL',
  15: 'SIGTERM',
  18: 'SIGCONT',
  19: 'SIGSTOP',
};

const EFFECTS: Record<number, string> = {
  1: 'terminado',
  2: 'interrumpido',
  9: 'terminado forzosamente',
  15: 'terminado suavemente',
  18: 'reanudado',
  19: 'suspendido temporalmente',
};

export const kill: CommandHandler = {
  name: 'kill',
  execute: (args, flags = []) => {
    if (flags.includes('-l')) {
      const list = Object.entries(SIGNALS)
        .map(([number, name]) => `${number}) ${name}`)
        .join('\n');
      return { stdout: `${list}\n`, stderr: '', exitCode: 0 };
    }

    const invalidFlag = flags.find(flag => !/^-\d+$/.test(flag));
    if (invalidFlag) {
      return { stdout: '', stderr: `kill: señal desconocida '${invalidFlag}'`, exitCode: 1 };
    }

    const operands = [...args];
    let signal = 15;
    const signalArg = operands[0];
    const signalFlag = flags.find(flag => /^-\d+$/.test(flag));
    if (signalArg && /^-\d+$/.test(signalArg)) {
      signal = parseInt(signalArg.slice(1), 10);
      operands.shift();
    } else if (signalFlag) {
      signal = parseInt(signalFlag.slice(1), 10);
    }

    const signalName = SIGNALS[signal];
    if (!signalName) {
      return { stdout: '', stderr: `kill: señal desconocida '${signal}'`, exitCode: 1 };
    }

    if (operands.length === 0) {
      return { stdout: '', stderr: `kill: PID inválido ''`, exitCode: 1 };
    }

    const out: string[] = [];
    const errs: string[] = [];
    let procs: ProcRow[] = [...currentProcesses()];
    let changed = false;
    for (const pid of operands) {
      if (!/^\d+$/.test(pid) || Number(pid) <= 0) {
        errs.push(`kill: PID inválido '${pid}'`);
        continue;
      }
      const idx = procs.findIndex((row) => row.pid === Number(pid));
      if (idx < 0) {
        errs.push(`kill: (${pid}) - No such process`);
        continue;
      }
      out.push(`Se envía ${signalName} (${signal}) al proceso PID ${pid}.\nEl proceso ${pid} es ${EFFECTS[signal]}.\n`);
      if (TERMINATING.has(signal)) {
        procs.splice(idx, 1);
        changed = true;
      } else if (signal === 19) {
        procs[idx] = { ...procs[idx], stat: 'T' + procs[idx].stat.slice(1) };
        changed = true;
      } else if (signal === 18 && procs[idx].stat.startsWith('T')) {
        procs[idx] = { ...procs[idx], stat: 'S' + procs[idx].stat.slice(1) };
        changed = true;
      }
    }
    if (changed) saveProcesses(procs);

    return {
      stdout: out.join(''),
      stderr: errs.join('\n'),
      exitCode: errs.length > 0 ? 1 : 0,
    };
  },
};
