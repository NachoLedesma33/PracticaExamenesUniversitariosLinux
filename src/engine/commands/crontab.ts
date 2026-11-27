import type { CommandHandler } from '../../types';

const LIST = '# Crontab del usuario\n30 18 * 5 3 ps\n*/30 * 20 * * ps\n40 8 1-5 * * ps\n45 18 */3 8,10,12 * ps\n';
const USAGE = 'uso: crontab [-u usuario] [-l | -e | -r]\n';
const FIELDS = [
  { min: 0, max: 59 },
  { min: 0, max: 23 },
  { min: 1, max: 31 },
  { min: 1, max: 12 },
  { min: 0, max: 7 },
];

function validField(value: string, min: number, max: number): boolean {
  return value.split(',').every(part => {
    const [expression, step] = part.split('/');
    if (step !== undefined && (!/^\d+$/.test(step) || Number(step) <= 0)) return false;
    if (expression === '*') return true;

    const range = expression.match(/^(\d+)-(\d+)$/);
    if (range) {
      const from = Number(range[1]);
      const to = Number(range[2]);
      return from >= min && from <= max && to >= min && to <= max && from <= to;
    }

    if (/^\d+$/.test(expression)) {
      const number = Number(expression);
      return number >= min && number <= max;
    }

    return false;
  });
}

export const crontab: CommandHandler = {
  name: 'crontab',
  execute: (args, flags = []) => {
    if (args.length >= 6) {
      const fields = args.slice(0, 5);
      const command = [...args.slice(5), ...flags].join(' ');
      const invalidIndex = fields.findIndex((field, index) =>
        !validField(field, FIELDS[index].min, FIELDS[index].max));
      if (invalidIndex >= 0 || !command) {
        return { stdout: '', stderr: `crontab: campo inválido '${fields[invalidIndex] ?? ''}'`, exitCode: 1 };
      }
      return { stdout: `crontab: tarea instalada: ${fields.join(' ')} ${command}\n`, stderr: '', exitCode: 0 };
    }

    if (flags.includes('-l')) {
      return { stdout: LIST, stderr: '', exitCode: 0 };
    }
    if (flags.includes('-e') || flags.includes('-r')) {
      return { stdout: '', stderr: '', exitCode: 0 };
    }
    return { stdout: '', stderr: USAGE, exitCode: 1 };
  },
};
