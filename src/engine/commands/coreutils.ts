import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { defaultVars } from '../expansion';

/** `true`: no hace nada y sale 0 (base de `&&`, `if`, scripts). */
export const trueCmd: CommandHandler = {
  name: 'true',
  execute: () => ({ stdout: '', stderr: '', exitCode: 0 }),
};

/** `false`: no hace nada y sale 1 (base de `||`, tests de scripts). */
export const falseCmd: CommandHandler = {
  name: 'false',
  execute: () => ({ stdout: '', stderr: '', exitCode: 1 }),
};

const YES_LIMIT = 20;

/** `yes [texto]`: repite el texto sin parar; acá se acota a unas líneas. */
export const yesCmd: CommandHandler = {
  name: 'yes',
  execute: (args, flags = []) => {
    if (flags.includes('--help') && args.length === 0) {
      return { stdout: 'Uso: yes [TEXTO]\nImprime TEXTO (o "y") una y otra vez.\n', stderr: '', exitCode: 0 };
    }
    const parts = [...flags, ...args].filter((p) => p !== '--');
    const text = parts.length > 0 ? parts.join(' ') : 'y';
    return { stdout: Array.from({ length: YES_LIMIT }, () => text).join('\n') + '\n', stderr: '', exitCode: 0 };
  },
};

/** basename textual (GNU): sin tocar el FS, solo el string. */
export function gnuBasename(p: string): string {
  if (p === '') return '.';
  const stripped = p.replace(/\/+$/, '');
  if (stripped === '') return '/';
  const idx = stripped.lastIndexOf('/');
  return idx >= 0 ? stripped.slice(idx + 1) : stripped;
}

/** dirname textual (GNU): sin tocar el FS, solo el string. */
export function gnuDirname(p: string): string {
  if (p === '') return '.';
  const stripped = p.replace(/\/+$/, '');
  if (stripped === '') return '/';
  const idx = stripped.lastIndexOf('/');
  if (idx < 0) return '.';
  if (idx === 0) return '/';
  const dir = stripped.slice(0, idx).replace(/\/+$/, '');
  return dir === '' ? '/' : dir;
}

function stripSuffix(name: string, suffix?: string): string {
  if (suffix && name.length > suffix.length && name.endsWith(suffix)) {
    return name.slice(0, -suffix.length);
  }
  return name;
}

export const basenameCmd: CommandHandler = {
  name: 'basename',
  execute: (args, flags = []) => {
    const multiple = flags.includes('-a') || flags.includes('--multiple');
    const zero = flags.includes('-z') || flags.includes('--zero');
    let suffix: string | undefined;
    const eq = flags.find((f) => f.startsWith('--suffix='));
    if (eq) suffix = eq.slice('--suffix='.length);
    const operands = [...args];
    if (suffix === undefined && flags.includes('-s')) {
      const attached = flags.find((f) => /^-(.)/.test(f) && f.length > 2 && !f.startsWith('--'));
      void attached;
      if (operands.length > 0) suffix = operands.shift();
    }
    if (operands.length === 0) {
      return { stdout: '', stderr: 'basename: falta el operando', exitCode: 1 };
    }
    if (!multiple && operands.length > 2) {
      return { stdout: '', stderr: 'basename: demasiados operandos', exitCode: 1 };
    }
    const names = multiple ? operands : [operands[0]!];
    const suf = multiple ? suffix : (operands[1] ?? suffix);
    const out = names.map((n) => stripSuffix(gnuBasename(n), suf));
    const sep = zero ? '\0' : '\n';
    return { stdout: out.join(sep) + sep, stderr: '', exitCode: 0 };
  },
};

export const dirnameCmd: CommandHandler = {
  name: 'dirname',
  execute: (args, flags = []) => {
    const zero = flags.includes('-z') || flags.includes('--zero');
    if (args.length === 0) {
      return { stdout: '', stderr: 'dirname: falta el operando', exitCode: 1 };
    }
    const sep = zero ? '\0' : '\n';
    const out = args.map(gnuDirname);
    return { stdout: out.join(sep) + sep, stderr: '', exitCode: 0 };
  },
};

const NUM_RE = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;

function decimalsOf(s: string): number {
  const dot = s.indexOf('.');
  return dot >= 0 ? s.length - dot - 1 : 0;
}

function formatWithDirective(value: number, fmt: string): string {
  const m = fmt.match(/^%([-+ 0#]*)(\d*)(?:\.(\d+))?([a-zA-Z%])$/);
  if (!m) return String(value);
  const [, flagStr = '', widthStr = '', precStr, conv = ''] = m;
  if (conv === '%') return '%';
  const width = widthStr ? parseInt(widthStr, 10) : 0;
  const prec = precStr !== undefined ? parseInt(precStr, 10) : undefined;
  let body: string;
  if (conv === 'd' || conv === 'i' || conv === 'u') {
    body = String(Math.trunc(value));
  } else if (conv === 'f' || conv === 'F') {
    body = value.toFixed(prec ?? 6);
  } else if (conv === 'e' || conv === 'E') {
    body = value.toExponential(prec ?? 6);
    if (conv === 'E') body = body.toUpperCase();
  } else if (conv === 'g' || conv === 'G') {
    body = String(parseFloat(value.toPrecision(prec ?? 6)));
    if (conv === 'G') body = body.toUpperCase();
  } else {
    body = String(value);
  }
  if (body.length >= width) return body;
  if (flagStr.includes('-')) return body.padEnd(width);
  if (flagStr.includes('0') && /^[+-]?\d/.test(body)) {
    return body.startsWith('-') || body.startsWith('+')
      ? body[0] + body.slice(1).padStart(width - 1, '0')
      : body.padStart(width, '0');
  }
  return body.padStart(width);
}

const SEQ_LIMIT = 10000;

export const seqCmd: CommandHandler = {
  name: 'seq',
  execute: (args, flags = []) => {
    const operands = [...args];
    // Incremento negativo (`seq 10 -2 0`): el parser lo entrega como flag
    // '-2'; en GNU seq es el operando del medio.
    for (const f of flags) {
      if (/^-\d+(\.\d+)?$/.test(f)) operands.splice(Math.min(1, operands.length), 0, f);
    }
    const equalWidth = flags.includes('-w') || flags.includes('--equal-width');
    let separator = '\n';
    let format: string | undefined;

    const eqSep = flags.find((f) => f.startsWith('--separator='));
    if (eqSep) separator = eqSep.slice('--separator='.length);
    const eqFmt = flags.find((f) => f.startsWith('--format='));
    if (eqFmt) format = eqFmt.slice('--format='.length);

    // El parser parte `-s,` / `-f%g` en flags de un carácter: se reconstruye.
    const reconstruct = (letter: string): string | undefined => {
      const idx = flags.indexOf('-' + letter);
      if (idx < 0) return undefined;
      const parts: string[] = [];
      for (let i = idx + 1; i < flags.length; i++) {
        const f = flags[i]!;
        const m = f.match(/^-([\s\S])$/);
        if (!m) break;
        const ch = m[1]!;
        if ('wsf'.includes(ch)) break;
        parts.push(ch);
      }
      return parts.length > 0 ? parts.join('') : undefined;
    };

    if (flags.includes('-s')) {
      const fromFlags = reconstruct('s');
      if (fromFlags !== undefined) separator = fromFlags;
      else if (operands.length > 0) separator = operands.shift()!;
    }
    if (flags.includes('-f')) {
      const fromFlags = reconstruct('f');
      if (fromFlags !== undefined) format = fromFlags;
      else if (operands.length > 0 && operands[0]!.startsWith('%')) format = operands.shift();
    }
    if (operands.length === 0 || operands.length > 3) {
      return { stdout: '', stderr: 'seq: se esperaba: seq [PRIMERO [INCREMENTO]] ÚLTIMO', exitCode: 1 };
    }
    for (const op of operands) {
      if (!NUM_RE.test(op.trim())) {
        return { stdout: '', stderr: `seq: número inválido '${op}'`, exitCode: 1 };
      }
    }
    let first = 1;
    let incr: number;
    let last: number;
    if (operands.length === 1) {
      last = Number(operands[0]);
      incr = 1;
    } else if (operands.length === 2) {
      first = Number(operands[0]);
      last = Number(operands[1]!);
      incr = first <= last ? 1 : -1;
    } else {
      first = Number(operands[0]);
      incr = Number(operands[1]!);
      last = Number(operands[2]!);
    }
    if (incr === 0) {
      return { stdout: '', stderr: 'seq: el incremento no puede ser cero', exitCode: 1 };
    }

    const prec = Math.max(...operands.map(decimalsOf));
    const plain = (v: number): string => {
      if (format) return formatWithDirective(v, format);
      return prec === 0 ? String(Math.trunc(v)) : v.toFixed(prec);
    };

    const values: number[] = [];
    for (let i = 0; ; i++) {
      const v = first + i * incr;
      if (incr > 0 ? v > last + 1e-9 : v < last - 1e-9) break;
      values.push(v);
      if (values.length > SEQ_LIMIT) {
        return { stdout: '', stderr: `seq: salida demasiado grande (límite del simulador: ${SEQ_LIMIT} líneas)`, exitCode: 1 };
      }
    }

    const rendered = values.map(plain);
    if (equalWidth && !format && rendered.length > 0) {
      const width = Math.max(plain(Math.min(first, last)).length, plain(Math.max(first, last)).length);
      for (let i = 0; i < rendered.length; i++) {
        const s = rendered[i]!;
        rendered[i] = s.startsWith('-') ? '-' + s.slice(1).padStart(width - 1, '0') : s.padStart(width, '0');
      }
    }
    return { stdout: rendered.length > 0 ? rendered.join(separator) + '\n' : '', stderr: '', exitCode: 0 };
  },
};

/** `printenv [VAR...]`: sin args vuelca el entorno; con args, el valor de cada una. */
export const printenvCmd: CommandHandler = {
  name: 'printenv',
  execute: (args, flags = []) => {
    const store = useTerminalStore.getState();
    const vars: Record<string, string> = { ...defaultVars(), ...(store.shellVars ?? {}) };
    const term = flags.includes('-0') || flags.includes('--null') ? '\0' : '\n';
    if (args.length === 0) {
      const out = Object.entries(vars).map(([k, v]) => `${k}=${v}`).join(term);
      return { stdout: out + (out ? term : ''), stderr: '', exitCode: 0 };
    }
    const out: string[] = [];
    let missing = false;
    for (const name of args) {
      if (name in vars) out.push(vars[name]!);
      else missing = true;
    }
    return { stdout: out.length > 0 ? out.join(term) + term : '', stderr: '', exitCode: missing ? 1 : 0 };
  },
};
