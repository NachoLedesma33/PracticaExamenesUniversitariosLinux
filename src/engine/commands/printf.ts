import type { CommandHandler } from '../../types';

function unescape(s: string): string {
  return s.replace(/\\(.)/g, (_m, c: string) =>
    c === 'n' ? '\n' : c === 't' ? '\t' : c === 'r' ? '\r' : c === '\\' ? '\\' : c === '0' ? '\0' : `\\${c}`,
  );
}

function pad(str: string, flags: string, width: number, numeric: boolean): string {
  if (width <= 0 || str.length >= width) return str;
  const wanted = width - str.length;
  if (flags.includes('-')) return str + ' '.repeat(wanted);
  if (numeric && flags.includes('0')) {
    // ceros después del signo (o del espacio de signo)
    const signLen = str.startsWith('-') || str.startsWith('+') || str.startsWith(' ') ? 1 : 0;
    return str.slice(0, signLen) + '0'.repeat(wanted) + str.slice(signLen);
  }
  return ' '.repeat(wanted) + str;
}

function formatOne(conv: string, raw: string, flags: string, width: number, prec: number | undefined): string {
  let body: string;
  let numeric = false;
  switch (conv) {
    case 's': {
      body = prec === undefined ? raw : raw.slice(0, prec);
      break;
    }
    case 'b': {
      body = unescape(raw);
      if (prec === undefined) break;
      body = body.slice(0, prec);
      break;
    }
    case 'c': {
      body = (raw[0] ?? '').slice(0, 1);
      break;
    }
    case 'd':
    case 'i': {
      numeric = true;
      let n = parseInt(raw, 10);
      if (!Number.isFinite(n)) n = 0;
      const neg = n < 0;
      let digits = String(Math.abs(n));
      if (prec !== undefined) {
        if (n === 0 && prec === 0) digits = '';
        else if (digits.length < prec) digits = '0'.repeat(prec - digits.length) + digits;
      }
      body = (neg ? '-' : flags.includes('+') ? '+' : flags.includes(' ') ? ' ' : '') + (digits || '0');
      if (prec !== undefined && digits === '') body = neg ? '-' : flags.includes('+') ? '+' : '';
      break;
    }
    case 'u': {
      numeric = true;
      const n = parseInt(raw, 10);
      body = String(Number.isFinite(n) ? n >>> 0 : 0);
      break;
    }
    case 'x':
    case 'X':
    case 'o': {
      numeric = true;
      const n = parseInt(raw, 10);
      const v = Number.isFinite(n) ? n >>> 0 : 0;
      body = conv === 'x' ? v.toString(16) : conv === 'X' ? v.toString(16).toUpperCase() : v.toString(8);
      if (prec === undefined) break;
      if (body.length < prec) body = '0'.repeat(prec - body.length) + body;
      break;
    }
    case 'f':
    case 'F': {
      numeric = true;
      const n = parseFloat(raw);
      body = (Number.isFinite(n) ? n : 0).toFixed(prec ?? 6);
      break;
    }
    case 'e':
    case 'E': {
      numeric = true;
      const n = parseFloat(raw);
      body = (Number.isFinite(n) ? n : 0).toExponential(prec ?? 6);
      if (conv === 'E') body = body.toUpperCase();
      break;
    }
    case 'g':
    case 'G': {
      numeric = true;
      const n = parseFloat(raw);
      body = String(Number.isFinite(n) ? n : 0);
      if (conv === 'G') body = body.toUpperCase();
      break;
    }
    default:
      body = raw;
  }
  return pad(body, flags, width, numeric);
}

export const printf: CommandHandler = {
  name: 'printf',
  execute: (args) => {
    if (args.length === 0) {
      return { stdout: '', stderr: 'printf: falta el formato\nuso: printf FORMATO [ARGUMENTOS...]', exitCode: 1 };
    }
    const format = args[0];
    const rest = args.slice(1);
    let out = '';
    let argIdx = 0;

    // El formato se reutiliza hasta agotar los argumentos (como bash/coreutils).
    let hasConv = false;
    do {
      hasConv = false;
      let i = 0;
      while (i < format.length) {
        const c = format[i];
        if (c === '\\' && i + 1 < format.length) {
          out += unescape(format.slice(i, i + 2));
          i += 2;
          continue;
        }
        if (c === '%' && i + 1 < format.length) {
          if (format[i + 1] === '%') {
            out += '%';
            i += 2;
            continue;
          }
          let j = i + 1;
          let flags = '';
          while (j < format.length && '-+ #0'.includes(format[j])) { flags += format[j]; j++; }
          let widthStr = '';
          if (format[j] === '*') {
            widthStr = String(parseInt(rest[argIdx++] ?? '0', 10) || 0);
            j++;
          } else {
            while (j < format.length && /\d/.test(format[j])) { widthStr += format[j]; j++; }
          }
          let precStr: string | undefined;
          if (format[j] === '.') {
            j++;
            if (format[j] === '*') {
              precStr = String(parseInt(rest[argIdx++] ?? '0', 10) || 0);
              j++;
            } else {
              precStr = '';
              while (j < format.length && /\d/.test(format[j])) { precStr += format[j]; j++; }
            }
          }
          while (j < format.length && 'hlLqjzt'.includes(format[j])) j++;
          const conv = format[j] ?? '';
          const raw = rest[argIdx] ?? '';
          if (argIdx < rest.length) {
            argIdx++;
            hasConv = true;
          }
          out += formatOne(
            conv,
            raw,
            flags,
            widthStr ? parseInt(widthStr, 10) || 0 : 0,
            precStr === undefined || precStr === '' ? (precStr === '' ? 0 : undefined) : parseInt(precStr, 10),
          );
          i = j + 1;
          continue;
        }
        out += c;
        i++;
      }
    } while (argIdx < rest.length && hasConv);

    return { stdout: out, stderr: '', exitCode: 0 };
  },
};
