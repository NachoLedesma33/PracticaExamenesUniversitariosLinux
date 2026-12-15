import type { CommandHandler } from '../../types';
import { currentProcesses, type ProcRow } from '../process-table';

const HEADER = 'top - 10:30:45 up 1 day,  2:15,  1 user,  load average: 0.15, 0.10, 0.05\nTareas:  98 total,   1 ejecutando,  97 durmiendo\n%Cpu(s):  2.3 us,  0.7 sy,  0.0 ni, 96.7 id,  0.3 wa\nMiB Mem:   15944.2 total,   8912.5 usada,   2144.3 libre\nMiB Swap:   2048.0 total,    456.0 usada,   1592.0 libre\n\n  PID USUARIO   PR  NI    VIRT    RES    SHR S  %CPU %MEM    TIME+ COMANDO\n';

const MEMMAP: Record<string, [number, number, number]> = {
  bash: [20348, 10560, 3840],
  ps: [16284, 5120, 3072],
  find: [8000, 2000, 1000],
};

function topLine(r: ProcRow): string {
  const [virt, res, shr] = MEMMAP[r.cmd] ?? [10000, 3000, 1000];
  const cmdShown = r.cmd === 'ps' ? 'top' : r.cmd;
  const timePlus = r.time.replace(/^00:/, '0:').replace(':', '.');
  return ` ${String(r.pid).padStart(4)} ${r.user.padEnd(9)} 20 ${String(r.nice).padStart(3)}  ${virt}  ${res}   ${shr} ${r.stat[0]}   ${r.cpu}  ${r.mem}   ${timePlus} ${cmdShown}\n`;
}

export const top: CommandHandler = {
  name: 'top',
  execute: (args, flags = []) => {
    const operands = [...args];
    let pid: number | undefined;

    for (const flag of flags) {
      if (flag === '-b') continue;

      if (flag === '-n' || flag === '--iterations') {
        const value = operands.shift();
        if (!value || !/^\d+$/.test(value) || Number(value) <= 0) {
          return { stdout: '', stderr: `top: iteraciones inválidas '${value ?? ''}'`, exitCode: 1 };
        }
      } else if (/^-n\d+$/.test(flag)) {
        const value = flag.slice(2);
        if (Number(value) <= 0) {
          return { stdout: '', stderr: `top: iteraciones inválidas '${value}'`, exitCode: 1 };
        }
      } else if (/^--iterations=/.test(flag)) {
        const value = flag.slice(13);
        if (!/^\d+$/.test(value) || Number(value) <= 0) {
          return { stdout: '', stderr: `top: iteraciones inválidas '${value}'`, exitCode: 1 };
        }
      } else if (flag === '-p' || flag === '--pid') {
        const value = operands.shift();
        if (!value || !/^\d+$/.test(value)) {
          return { stdout: '', stderr: `top: PID inválido '${value ?? ''}'`, exitCode: 1 };
        }
        pid = Number(value);
      } else if (/^-p\d+$/.test(flag)) {
        pid = Number(flag.slice(2));
      } else if (/^--pid=/.test(flag)) {
        const value = flag.slice(6);
        if (!/^\d+$/.test(value)) {
          return { stdout: '', stderr: `top: PID inválido '${value}'`, exitCode: 1 };
        }
        pid = Number(value);
      } else {
        return { stdout: '', stderr: `top: opción desconocida '${flag}'`, exitCode: 1 };
      }
    }

    if (operands.length > 0) {
      return { stdout: '', stderr: `top: argumento desconocido '${operands[0]}'`, exitCode: 1 };
    }

    const procs = currentProcesses();
    let selected = procs;
    if (pid !== undefined) {
      selected = procs.filter((r) => r.pid === pid);
      if (selected.length === 0) {
        return { stdout: '', stderr: `top: proceso '${pid}' no encontrado`, exitCode: 1 };
      }
    }

    return { stdout: HEADER + selected.map(topLine).join(''), stderr: '', exitCode: 0 };
  },
};
