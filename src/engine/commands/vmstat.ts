import type { CommandHandler } from '../../types';

const LABELS = ['r', 'b', 'swpd', 'libre', 'buff', 'cache', 'si', 'so', 'bi', 'bo', 'in', 'cs', 'us', 'sy', 'id', 'wa', 'st'];
const VALUES = [1, 0, 456, 2144, 1024, 4888, 0, 1, 10, 20, 30, 40, 2, 1, 96, 0, 0];
// Anchos fijos por columna (como procps): header y datos usan los mismos.
const WIDTHS = [2, 2, 5, 5, 5, 7, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3];
// Grupos de la primera línea: [etiqueta, desde, hasta] (índices en LABELS)
const GROUPS: [string, number, number][] = [
  ['procs', 0, 1],
  ['memoria', 2, 5],
  ['swap', 6, 7],
  ['io', 8, 9],
  ['sistema', 10, 11],
  ['cpu', 12, 16],
];

function groupLine(): string {
  return GROUPS.map(([label, from, to]) => {
    const span = WIDTHS.slice(from, to + 1).reduce((a, b) => a + b, 0) + (to - from);
    if (label.length >= span) return label;
    const totalPad = span - label.length;
    const left = Math.floor(totalPad / 2);
    return '-'.repeat(left) + label + '-'.repeat(totalPad - left);
  }).join(' ');
}

function alignedLine(cells: (string | number)[]): string {
  return cells.map((c, i) => String(c).padStart(WIDTHS[i])).join(' ');
}

export const vmstat: CommandHandler = {
  name: 'vmstat',
  execute: (args) => {
    const count = args[1] || '1';
    const header = `${groupLine()}\n${alignedLine(LABELS)}\n`;
    const lines: string[] = [];
    const max = parseInt(count) || 1;
    for (let i = 0; i < max; i++) {
      lines.push(alignedLine(VALUES));
    }
    return { stdout: header + lines.join('\n') + '\n', stderr: '', exitCode: 0 };
  },
};
