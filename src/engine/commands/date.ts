import type { CommandHandler } from '../../types';

// Reloj real del sistema (hora local del navegador): `date` muestra la
// fecha y hora actuales de verdad, igual que en una terminal real.

const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const pad2 = (n: number) => String(n).padStart(2, '0');

function formatDefault(d: Date): string {
  const day = String(d.getDate()).padStart(2, ' ');
  return `${WEEKDAYS_SHORT[d.getDay()]} ${MONTHS_SHORT[d.getMonth()]} ${day} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())} ART ${d.getFullYear()}`;
}

function formatWith(d: Date, format: string): string {
  const dayOfYear = Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 86400000);
  const tokens: Record<string, string> = {
    Y: String(d.getFullYear()).padStart(4, '0'),
    y: pad2(d.getFullYear() % 100),
    m: pad2(d.getMonth() + 1),
    d: pad2(d.getDate()),
    e: String(d.getDate()).padStart(2, ' '),
    H: pad2(d.getHours()),
    M: pad2(d.getMinutes()),
    S: pad2(d.getSeconds()),
    F: `${String(d.getFullYear()).padStart(4, '0')}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`,
    T: `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`,
    s: String(Math.floor(d.getTime() / 1000)),
    a: WEEKDAYS_SHORT[d.getDay()],
    A: WEEKDAYS_LONG[d.getDay()],
    b: MONTHS_SHORT[d.getMonth()],
    B: MONTHS_LONG[d.getMonth()],
    h: MONTHS_SHORT[d.getMonth()],
    p: d.getHours() < 12 ? 'AM' : 'PM',
    j: String(dayOfYear).padStart(3, '0'),
    '%': '%',
  };
  return format.replace(/%([YymdeHMSFsaABhpj%])/g, (_m, ch: string) => tokens[ch] ?? _m);
}

function parseDateExpr(raw: string, base: Date): Date | null {
  const expr = raw.trim();
  if (!expr) return null;
  const lower = expr.toLowerCase();

  if (lower === 'now') return new Date(base.getTime());
  if (lower === 'today' || lower === 'tomorrow' || lower === 'yesterday') {
    const d = new Date(base.getTime());
    if (lower === 'tomorrow') d.setDate(d.getDate() + 1);
    if (lower === 'yesterday') d.setDate(d.getDate() - 1);
    if (lower === 'today') d.setHours(0, 0, 0, 0);
    return d;
  }

  if (expr.startsWith('@')) {
    const secs = Number(expr.slice(1));
    return Number.isFinite(secs) ? new Date(secs * 1000) : null;
  }

  const rel = expr.match(/^([+-])?\s*(\d+)\s+(seconds?|minutes?|hours?|days?|weeks?|months?|years?)$/i);
  if (rel) {
    const sign = rel[1] === '-' ? -1 : 1;
    const n = sign * parseInt(rel[2], 10);
    const unit = rel[3].toLowerCase().replace(/s$/, '');
    const d = new Date(base.getTime());
    if (unit === 'second') d.setSeconds(d.getSeconds() + n);
    else if (unit === 'minute') d.setMinutes(d.getMinutes() + n);
    else if (unit === 'hour') d.setHours(d.getHours() + n);
    else if (unit === 'day') d.setDate(d.getDate() + n);
    else if (unit === 'week') d.setDate(d.getDate() + n * 7);
    else if (unit === 'month') d.setMonth(d.getMonth() + n);
    else d.setFullYear(d.getFullYear() + n);
    return d;
  }

  const iso = expr.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/);
  if (iso) {
    const y = parseInt(iso[1], 10);
    const mo = parseInt(iso[2], 10);
    const da = parseInt(iso[3], 10);
    const hh = iso[4] ? parseInt(iso[4], 10) : 0;
    const mm = iso[5] ? parseInt(iso[5], 10) : 0;
    const ss = iso[6] ? parseInt(iso[6], 10) : 0;
    const d = new Date(y, mo - 1, da, hh, mm, ss);
    const valid = d.getFullYear() === y && d.getMonth() === mo - 1 && d.getDate() === da
      && d.getHours() === hh && d.getMinutes() === mm && d.getSeconds() === ss;
    return valid ? d : null;
  }

  const parsed = Date.parse(expr);
  return Number.isFinite(parsed) ? new Date(parsed) : null;
}

export const date: CommandHandler = {
  name: 'date',
  execute: (args, flags) => {
    // El parser separa flags y args (pierde intercalado): -d queda en flags y
    // su valor y el +FORMATO quedan en args, en cualquier orden relativo.
    let dateExpr: string | undefined;
    let missingValue = false;

    const formatArg = args.find((a) => a.startsWith('+') && a.includes('%'));
    const valueCandidates = args.filter((a) => a !== formatArg);

    for (let i = 0; i < flags.length; i++) {
      const f = flags[i];
      if (f === '-d' || f === '--date') {
        const fromArgs = valueCandidates.find((a) => a !== '-d' && !a.startsWith('--date'));
        const fromFlags = flags[i + 1];
        dateExpr = fromArgs ?? (fromFlags && !fromFlags.startsWith('-') ? fromFlags : undefined);
        if (dateExpr === undefined) missingValue = true;
      } else if (f.startsWith('--date=')) {
        dateExpr = f.slice('--date='.length);
      } else if (f.startsWith('-d') && f.length > 2) {
        dateExpr = f.slice(2);
      }
    }

    // Llamadas directas al handler: -d puede venir dentro de args.
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '-d' || a === '--date') {
        const v = args[i + 1];
        if (v === undefined) missingValue = true;
        else if (dateExpr === undefined) dateExpr = v;
      } else if (a.startsWith('--date=')) {
        if (dateExpr === undefined) dateExpr = a.slice('--date='.length);
      } else if (a.startsWith('-d') && a.length > 2 && !a.startsWith('+')) {
        if (dateExpr === undefined) dateExpr = a.slice(2);
      }
    }

    if (missingValue) {
      return { stdout: '', stderr: "date: option requires an argument -- 'd'", exitCode: 1 };
    }

    let format: string | undefined = formatArg ? formatArg.slice(1) : undefined;
    if (format === undefined) {
      const plusArg = args.find((a) => a.startsWith('+') && a !== dateExpr);
      if (plusArg) format = plusArg.slice(1);
    }

    let current = new Date();
    if (dateExpr !== undefined) {
      const parsed = parseDateExpr(dateExpr, current);
      if (!parsed) {
        return { stdout: '', stderr: `date: invalid date '${dateExpr}'`, exitCode: 1 };
      }
      current = parsed;
    }

    const out = format !== undefined ? formatWith(current, format) : formatDefault(current);
    return { stdout: `${out}\n`, stderr: '', exitCode: 0 };
  },
};
