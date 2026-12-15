import type { CommandHandler } from '../../types';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEK_HEADER = 'Mo Tu We Th Fr Sa Su';

/** Calendario de un mes (lunes primero, como `cal` de util-linux). */
function monthCalendar(year: number, month: number): string {
  const title = `${MONTH_NAMES[month - 1]} ${year}`;
  const pad = Math.max(0, Math.floor((20 - title.length) / 2));
  const header = ' '.repeat(pad) + title;

  const first = new Date(0);
  first.setUTCFullYear(year, month - 1, 1);
  const startOffset = (first.getUTCDay() + 6) % 7; // domingo=0 -> lunes=0
  const last = new Date(0);
  last.setUTCFullYear(year, month, 0);
  const daysInMonth = last.getUTCDate();

  const cells: string[] = [];
  for (let i = 0; i < startOffset; i++) cells.push('  ');
  for (let d = 1; d <= daysInMonth; d++) cells.push(String(d).padStart(2));
  const weeks: string[] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7).join(' '));
  }
  return [header, WEEK_HEADER, ...weeks].join('\n');
}

/**
 * `cal [mes] año` / `cal año`: sin args muestra el mes actual (igual que
 * `date`, reloj real); un año suelto lista los 12 meses.
 */
/** Mes por número o por nombre/prefijo en inglés (`feb`, `september`...). */
function parseMonthArg(a: string): number | null {
  if (/^\d+$/.test(a)) {
    const n = parseInt(a, 10);
    return n >= 1 && n <= 12 ? n : null;
  }
  const lower = a.toLowerCase();
  if (lower.length < 3) return null;
  const hits = MONTH_NAMES.map((m, i) => [m.toLowerCase(), i + 1] as const).filter(([m]) => m.startsWith(lower));
  return hits.length === 1 ? hits[0][1] : null;
}

export const cal: CommandHandler = {
  name: 'cal',
  execute: (args) => {
    if (args.length === 2 && !/^\d+$/.test(args[1])) {
      return { stdout: '', stderr: `cal: '${args[1]}': no es un número válido`, exitCode: 1 };
    }
    if (args.length === 1 && !/^\d+$/.test(args[0])) {
      return { stdout: '', stderr: `cal: '${args[0]}': no es un número válido`, exitCode: 1 };
    }

    if (args.length === 0) {
      const now = new Date();
      return { stdout: `${monthCalendar(now.getFullYear(), now.getMonth() + 1)}\n`, stderr: '', exitCode: 0 };
    }
    if (args.length === 1) {
      const year = parseInt(args[0], 10);
      const blocks = MONTH_NAMES.map((_, i) => monthCalendar(year, i + 1));
      return { stdout: blocks.join('\n\n') + '\n', stderr: '', exitCode: 0 };
    }
    if (args.length === 2) {
      const month = parseMonthArg(args[0]);
      const year = parseInt(args[1], 10);
      if (month === null) {
        return { stdout: '', stderr: `cal: mes inválido '${args[0]}' (debe ser entre 1 y 12 o un nombre de mes)`, exitCode: 1 };
      }
      return { stdout: `${monthCalendar(year, month)}\n`, stderr: '', exitCode: 0 };
    }
    return { stdout: '', stderr: 'cal: uso: cal [mes] año', exitCode: 1 };
  },
};
