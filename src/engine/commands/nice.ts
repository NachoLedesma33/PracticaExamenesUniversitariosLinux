import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { currentProcesses, saveProcesses, type ProcRow } from '../process-table';
import { formatClockHM } from '../../utils/sim-clock';

const MIN_NI = -20;
const MAX_NI = 19;

export const nice: CommandHandler = {
  name: 'nice',
  execute: (args, flags = []) => {
    const operands = [...args];
    let ni: number | undefined;

    for (const flag of flags) {
      if (flag === '-n' || flag === '--adjustment') {
        const value = operands.shift();
        if (!value || !/^[+-]?\d+$/.test(value)) {
          return { stdout: '', stderr: `nice: NI inválido '${value ?? ''}'`, exitCode: 1 };
        }
        ni = parseInt(value, 10);
      } else if (/^--adjustment=/.test(flag)) {
        const value = flag.slice(13);
        if (!/^[+-]?\d+$/.test(value)) {
          return { stdout: '', stderr: `nice: NI inválido '${value}'`, exitCode: 1 };
        }
        ni = parseInt(value, 10);
      } else if (/^-n[+-]?\d+$/.test(flag)) {
        ni = parseInt(flag.slice(2), 10);
      } else if (/^-?\d+$/.test(flag)) {
        ni = parseInt(flag, 10);
      } else {
        return { stdout: '', stderr: `nice: opción desconocida '${flag}'`, exitCode: 1 };
      }
    }

    if (ni === undefined) {
      const first = operands[0];
      if (first && /^[+-]?\d+$/.test(first)) {
        ni = parseInt(first, 10);
        operands.shift();
      } else {
        ni = 10;
      }
    }

    const command = operands.join(' ');
    if (!command) {
      return { stdout: '', stderr: 'nice: faltan operandos', exitCode: 1 };
    }

    if (!Number.isFinite(ni) || ni < MIN_NI || ni > MAX_NI) {
      return { stdout: '', stderr: `nice: NI fuera de rango (${MIN_NI}..${MAX_NI}): '${ni}'`, exitCode: 1 };
    }

    const priority = ni < 0 ? 'mayor prioridad' : ni === 0 ? 'prioridad por defecto' : 'menor prioridad';

    // El proceso lanzado entra en la tabla de sesión (visible en ps/top).
    const store = useTerminalStore.getState();
    const procs = currentProcesses();
    const pid = Math.max(3100, ...procs.map((p) => p.pid)) + 1;
    const row: ProcRow = {
      user: store.user, pid, ppid: procs.some((p) => p.cmd === 'bash') ? 1234 : 1,
      tty: 'pts/0', time: '00:00:00', cmd: command, stat: 'S', cpu: '0.0', mem: '0.1',
      stime: formatClockHM(new Date()), uid: store.user === 'root' ? 0 : 1000, nice: ni,
    };
    saveProcesses([...procs, row]);

    return {
      stdout: `Lanza ${command} con NI=${ni}.\nEl proceso se ejecuta con ${priority}.\n`,
      stderr: '',
      exitCode: 0,
    };
  },
};
