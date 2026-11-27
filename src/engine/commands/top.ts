import type { CommandHandler } from '../../types';

const HEADER = 'top - 10:30:45 up 1 day,  2:15,  1 user,  load average: 0.15, 0.10, 0.05\nTareas:  98 total,   1 ejecutando,  97 durmiendo\n%Cpu(s):  2.3 us,  0.7 sy,  0.0 ni, 96.7 id,  0.3 wa\nMiB Mem:   15944.2 total,   8912.5 usada,   2144.3 libre\nMiB Swap:   2048.0 total,    456.0 usada,   1592.0 libre\n\n  PID USUARIO   PR  NI    VIRT    RES    SHR S  %CPU %MEM    TIME+ COMANDO\n';
const ROWS = [
  ' 1234 usuario   20   0  20348  10560   3840 S   0.3  0.7   0:01.23 bash\n',
  ' 2345 usuario   20   0  16284   5120   3072 R   0.0  0.3   0:00.01 top\n',
];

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

    let rows = ROWS;
    if (pid !== undefined) {
      rows = ROWS.filter(row => row.trimStart().startsWith(`${pid} `));
      if (rows.length === 0) {
        return { stdout: '', stderr: `top: proceso '${pid}' no encontrado`, exitCode: 1 };
      }
    }

    return { stdout: HEADER + rows.join(''), stderr: '', exitCode: 0 };
  },
};
