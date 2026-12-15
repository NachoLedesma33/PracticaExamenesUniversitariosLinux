import { useTerminalStore } from '../store/useTerminalStore';
import { resolvePath } from '../utils';

/** Cola de respuestas para comandos interactivos -i (rm/cp/mv). */
export const confirmQueue: string[] = [];

export function shiftConfirmAnswer(): boolean | undefined {
  const raw = confirmQueue.shift();
  if (raw === undefined) return undefined;
  return /^\s*(s|y|sí|si|yes)\b/i.test(raw);
}

export interface ExpandContext {
  vars: Record<string, string>;
  args: string[];
  scriptName: string;
  lastExitCode: number;
  /** PID del último trabajo en segundo plano ($!), si hubo. */
  lastBgPid?: number;
  /** Línea actual del script para $LINENO (Fase 4); en la terminal interactiva, 1. */
  lineNo?: number;
}

/** $RANDOM de bash: entero nuevo 0..32767 en cada expansión (Fase 4). */
export function randomBash(): number {
  return Math.floor(Math.random() * 32768);
}

export function defaultVars(): Record<string, string> {
  const s = useTerminalStore.getState();
  return {
    HOME: '/home/usuario',
    USER: s.user || 'usuario',
    LOGNAME: s.user || 'usuario',
    HOSTNAME: s.hostname || 'sopractica',
    PATH: '/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin',
    SHELL: '/bin/bash',
    TERM: 'xterm-256color',
    PWD: s.cwd || '/home/usuario',
    PS1: '\\u@\\h:\\w\\$ ',
    ...(s.shellVars ?? {}),
  };
}

// ---------- Aritmética ----------
type ArithToken =
  | { kind: 'num'; value: number }
  | { kind: 'var'; name: string }
  | { kind: 'op'; value: string };

function tokenizeArith(expr: string): ArithToken[] {
  const tokens: ArithToken[] = [];
  let i = 0;
  while (i < expr.length) {
    const c = expr[i];
    if (/\s/.test(c)) { i++; continue; }
    if (/\d/.test(c)) {
      let j = i;
      while (j < expr.length && /\d/.test(expr[j])) j++;
      tokens.push({ kind: 'num', value: parseInt(expr.slice(i, j), 10) });
      i = j;
      continue;
    }
    if (c === '$') {
      i++;
      let j = i;
      if (expr[j] === '{') {
        j++;
        const start = j;
        while (j < expr.length && expr[j] !== '}') j++;
        tokens.push({ kind: 'var', name: expr.slice(start, j) });
        i = j + 1;
        continue;
      }
      while (j < expr.length && /[A-Za-z0-9_]/.test(expr[j])) j++;
      tokens.push({ kind: 'var', name: expr.slice(i, j) });
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      let j = i;
      while (j < expr.length && /[A-Za-z0-9_]/.test(expr[j])) j++;
      tokens.push({ kind: 'var', name: expr.slice(i, j) });
      i = j;
      continue;
    }
    const two = expr.slice(i, i + 2);
    if (['<=', '>=', '==', '!=', '&&', '||'].includes(two)) {
      tokens.push({ kind: 'op', value: two });
      i += 2;
      continue;
    }
    tokens.push({ kind: 'op', value: c });
    i++;
  }
  return tokens;
}

export function evalArithmetic(expr: string, vars: Record<string, string>): number {
  const tokens = tokenizeArith(expr);
  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];

  const parsePrimary = (): number => {
    const tok = next();
    if (!tok) return 0;
    if (tok.kind === 'num') return tok.value;
    if (tok.kind === 'var') {
      if (tok.name === 'RANDOM') return randomBash();
      const raw = vars[tok.name] ?? '';
      const n = parseInt(raw, 10);
      return Number.isFinite(n) ? n : 0;
    }
    if (tok.kind === 'op' && tok.value === '(') {
      const v = parseOr();
      if (peek()?.kind === 'op' && (peek() as { value: string }).value === ')') next();
      return v;
    }
    if (tok.kind === 'op' && tok.value === '-') return -parsePrimary();
    if (tok.kind === 'op' && tok.value === '+') return parsePrimary();
    if (tok.kind === 'op' && tok.value === '!') return parsePrimary() === 0 ? 1 : 0;
    return 0;
  };

  const parseTerm = (): number => {
    let left = parsePrimary();
    while (peek()?.kind === 'op' && ['*', '/', '%'].includes((peek() as { value: string }).value)) {
      const op = (next() as { value: string }).value;
      const right = parsePrimary();
      if (op === '*') left = left * right;
      else if (op === '/') left = right === 0 ? 0 : Math.trunc(left / right);
      else left = right === 0 ? 0 : left % right;
    }
    return left;
  };

  const parseAdd = (): number => {
    let left = parseTerm();
    while (peek()?.kind === 'op' && ['+', '-'].includes((peek() as { value: string }).value)) {
      const op = (next() as { value: string }).value;
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseCompare = (): number => {
    let left = parseAdd();
    while (peek()?.kind === 'op' && ['<=', '>=', '<', '>', '==', '!='].includes((peek() as { value: string }).value)) {
      const op = (next() as { value: string }).value;
      const right = parseAdd();
      if (op === '<') left = left < right ? 1 : 0;
      else if (op === '>') left = left > right ? 1 : 0;
      else if (op === '<=') left = left <= right ? 1 : 0;
      else if (op === '>=') left = left >= right ? 1 : 0;
      else if (op === '==') left = left === right ? 1 : 0;
      else left = left !== right ? 1 : 0;
    }
    return left;
  };

  const parseOr = (): number => {
    let left = parseCompare();
    while (peek()?.kind === 'op' && (peek() as { value: string }).value === '||') {
      next();
      const right = parseCompare();
      left = left !== 0 || right !== 0 ? 1 : 0;
    }
    while (peek()?.kind === 'op' && (peek() as { value: string }).value === '&&') {
      next();
      const right = parseCompare();
      left = left !== 0 && right !== 0 ? 1 : 0;
    }
    return left;
  };

  return tokens.length === 0 ? 0 : parseOr();
}

// ---------- Expansión de texto ($VAR, ${...}, $(( )), $( ), ``) ----------
function findMatchingParen(input: string, openIdx: number): number {
  let depth = 0;
  let inQuote: string | null = null;
  for (let i = openIdx; i < input.length; i++) {
    const c = input[i];
    if (inQuote) {
      if (c === inQuote) inQuote = null;
      continue;
    }
    if (c === '"' || c === "'") { inQuote = c; continue; }
    if (c === '(') depth++;
    else if (c === ')') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function expandBraced(inner: string, ctx: ExpandContext, execSub: (cmd: string) => string): string {
  const getVar = (name: string): string => {
    if (name === 'RANDOM') return String(randomBash());
    if (name === 'LINENO' && ctx.lineNo !== undefined) return String(ctx.lineNo);
    if (name === '#') return String(ctx.args.length);
    if (name === '?') return String(ctx.lastExitCode);
    if (name === '@' || name === '*') return ctx.args.join(' ');
    if (name === '0') return ctx.scriptName;
    if (/^\d+$/.test(name)) return ctx.args[parseInt(name, 10) - 1] ?? '';
    return ctx.vars[name] ?? '';
  };

  if (inner.startsWith('#') && inner.length > 1 && /^[A-Za-z_][A-Za-z0-9_]*$/.test(inner.slice(1))) {
    return String(getVar(inner.slice(1)).length);
  }
  const m = inner.match(/^([A-Za-z_][A-Za-z0-9_]*|[0-9?@*#])(.*)$/s);
  if (!m) return '';
  const name = m[1];
  const rest = m[2];
  if (!rest) return getVar(name);
  const current = getVar(name);
  const isSet = name in ctx.vars || /^\d+$/.test(name) ? (name in ctx.vars || getVar(name) !== '' || ctx.args.length >= parseInt(name || '0', 10)) : current !== '';

  const opMatch = rest.match(/^(:-|-|:\+|\+|:=|=)([\s\S]*)$/);
  if (opMatch) {
    const [, op, word] = opMatch;
    const expandedWord = expandText(word, ctx, execSub);
    if (op === ':-') return (!isSet || current === '') ? expandedWord : current;
    if (op === '-') return !isSet ? expandedWord : current;
    if (op === ':+') return (isSet && current !== '') ? expandedWord : '';
    if (op === '+') return isSet ? expandedWord : '';
    if (op === ':=') {
      if (!isSet || current === '') { ctx.vars[name] = expandedWord; return expandedWord; }
      return current;
    }
    if (op === '=') {
      if (!isSet) { ctx.vars[name] = expandedWord; return expandedWord; }
      return current;
    }
  }
  const substr = rest.match(/^:(-?\d+)(?::(-?\d+))?$/);
  if (substr) {
    const start = parseInt(substr[1], 10);
    const len = substr[2] !== undefined ? parseInt(substr[2], 10) : undefined;
    const from = start < 0 ? Math.max(0, current.length + start) : start;
    return len !== undefined ? current.slice(from, from + len) : current.slice(from);
  }
  return current;
}

export function expandText(
  input: string,
  ctx: ExpandContext,
  execSub: (cmd: string) => string,
  keepQuotes = false,
): string {
  let out = '';
  let i = 0;
  let inSingle = false;
  let inDouble = false;
  while (i < input.length) {
    const c = input[i];
    if (c === "'" && !inDouble) {
      if (keepQuotes) out += c;
      inSingle = !inSingle;
      i++;
      continue;
    }
    if (c === '"' && !inSingle) {
      if (keepQuotes) out += c;
      inDouble = !inDouble;
      i++;
      continue;
    }
    // En comillas dobles, \$ \` \" \\ son el carácter literal (como en bash)
    if (c === '\\' && inDouble && !inSingle && '$`"\\'.includes(input[i + 1] ?? '')) {
      out += input[i + 1];
      i += 2;
      continue;
    }
    if (c === '`' && !inSingle) {
      const end = input.indexOf('`', i + 1);
      if (end >= 0) {
        out += execSub(input.slice(i + 1, end)).replace(/\n$/, '');
        i = end + 1;
        continue;
      }
    }
    if (c === '$' && !inSingle) {
      // $(( expr ))
      if (input.startsWith('$((', i)) {
        const open = i + 1; // '(' externo
        const close = findMatchingParen(input, open);
        if (close > i) {
          const rawExpr = input.slice(i + 3, close - 1);
          // Parámetros especiales dentro de $((...)): $# $@ $* $? $0 $! $-
          const expr = rawExpr
            .replace(/\$#/g, String(ctx.args.length))
            .replace(/\$[@*]/g, ctx.args.join(' '))
            .replace(/\$\?/g, String(ctx.lastExitCode))
            .replace(/\$!/g, ctx.lastBgPid !== undefined ? String(ctx.lastBgPid) : '0')
            .replace(/\$0(?![0-9A-Za-z_])/g, '0');
          out += String(evalArithmetic(expr, ctx.vars));
          i = close + 1;
          continue;
        }
      }
      // $( cmd )
      if (input[i + 1] === '(') {
        const close = findMatchingParen(input, i + 1);
        if (close > i) {
          const inner = input.slice(i + 2, close);
          out += execSub(inner).replace(/\n$/, '');
          i = close + 1;
          continue;
        }
      }
      // ${...}
      if (input[i + 1] === '{') {
        const end = input.indexOf('}', i + 2);
        if (end >= 0) {
          out += expandBraced(input.slice(i + 2, end), ctx, execSub);
          i = end + 1;
          continue;
        }
      }
      const nextCh = input[i + 1] ?? '';
      if (nextCh === '$') { out += '4242'; i += 2; continue; }
      if (nextCh === '?') { out += String(ctx.lastExitCode); i += 2; continue; }
      if (nextCh === '#') { out += String(ctx.args.length); i += 2; continue; }
      if (nextCh === '@' || nextCh === '*') { out += ctx.args.join(' '); i += 2; continue; }
      if (nextCh === '!') { out += ctx.lastBgPid !== undefined ? String(ctx.lastBgPid) : ''; i += 2; continue; }
      if (nextCh === '-') { out += 'himBH'; i += 2; continue; }
      if (/[0-9]/.test(nextCh)) {
        const n = parseInt(nextCh, 10);
        out += n === 0 ? ctx.scriptName : (ctx.args[n - 1] ?? '');
        i += 2;
        continue;
      }
      if (/[A-Za-z_]/.test(nextCh)) {
        let j = i + 1;
        while (j < input.length && /[A-Za-z0-9_]/.test(input[j])) j++;
        const varName = input.slice(i + 1, j);
        if (varName === 'RANDOM') out += String(randomBash());
        else if (varName === 'LINENO' && ctx.lineNo !== undefined) out += String(ctx.lineNo);
        else out += ctx.vars[varName] ?? '';
        i = j;
        continue;
      }
      out += c;
      i++;
      continue;
    }
    out += c;
    i++;
  }
  return out;
}

// ---------- Glob ----------
export function globToRegExp(pattern: string): RegExp {
  let re = '^';
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i];
    if (c === '*') re += '.*';
    else if (c === '?') re += '.';
    else if (c === '[') {
      let j = i + 1;
      if (pattern[j] === '!') j++;
      if (pattern[j] === ']') j++;
      while (j < pattern.length && pattern[j] !== ']') j++;
      if (j >= pattern.length) {
        re += '\\[';
      } else {
        let cls = pattern.slice(i + 1, j);
        if (cls.startsWith('!')) cls = '^' + cls.slice(1);
        re += '[' + cls.replace(/\\/g, '\\\\') + ']';
        i = j;
      }
    } else {
      re += c.replace(/[.+^${}()|\\]/g, '\\$&');
    }
  }
  re += '$';
  return new RegExp(re);
}

export function hasGlobChars(s: string): boolean {
  return /[*?[]/.test(s);
}

function expandOneGlob(arg: string): string[] {
  const store = useTerminalStore.getState();
  const slash = arg.lastIndexOf('/');
  const dirPart = slash >= 0 ? arg.slice(0, slash) : '';
  const basePattern = slash >= 0 ? arg.slice(slash + 1) : arg;
  if (!hasGlobChars(basePattern) && !hasGlobChars(dirPart)) return [arg];

  // Patrón con glob en el directorio: solo soportamos un nivel con * en el último componente.
  const searchDirRaw = dirPart === '' ? store.cwd : dirPart.startsWith('/') ? dirPart : store.cwd.replace(/\/$/, '') + '/' + dirPart;
  const searchDir = resolvePath('/', searchDirRaw.split('/').filter(Boolean).join('/'));
  const entries: string[] = store.listDir(searchDir) ?? [];
  const re = globToRegExp(basePattern);
  const allowHidden = basePattern.startsWith('.');
  const matches = entries.filter((e: string) => (allowHidden || !e.startsWith('.')) && re.test(e)).sort();
  if (matches.length === 0) return [arg];
  return matches.map((m: string) => {
    if (arg.startsWith('/')) return searchDir.replace(/\/$/, '') + '/' + m;
    if (dirPart === '') return m;
    return dirPart.replace(/\/$/, '') + '/' + m;
  });
}

export function expandGlobs(args: string[], argQuoted: boolean[] | undefined): string[] {
  const out: string[] = [];
  args.forEach((arg, idx) => {
    if (argQuoted?.[idx]) {
      out.push(arg);
      return;
    }
    if (!hasGlobChars(arg)) {
      out.push(arg);
      return;
    }
    out.push(...expandOneGlob(arg));
  });
  return out;
}
