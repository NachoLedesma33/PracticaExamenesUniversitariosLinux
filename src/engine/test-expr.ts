import { useTerminalStore } from '../store/useTerminalStore';
import { resolvePath, canRead, canWrite, canExecute } from '../utils';
import { globToRegExp } from './expansion';

/**
 * Evaluador de expresiones `test` / `[ ]` / `[[ ]]` sobre tokens ya expandidos
 * (las comillas ya fueron removidas por el tokenizador; un `""` explícito llega
 * como token vacío, igual que en bash).
 *
 * Precedencia: `!` y paréntesis > `-a`/`&&` > `-o`/`||`.
 * Modo extendido (`[[ ]]`): suma `=~` (regex), `==`/`!=` como patrón glob,
 * `&&`/`||` como conectores y `-o` unario (nombre de opción de shell).
 */

export interface TestExprOptions {
  extended?: boolean;
  /** Variables de shell (para -v / -R). */
  vars?: Record<string, string>;
  /** Parámetros posicionales (para -v NUM). */
  args?: string[];
  /** Opciones de shell activas (para -o). */
  options?: Set<string>;
}

const UNARY_OPS = new Set([
  '-e', '-a', '-f', '-d', '-b', '-c', '-L', '-h', '-p', '-S', '-s',
  '-r', '-w', '-x', '-O', '-G', '-k', '-N', '-t', '-z', '-n', '-v', '-R',
]);
const BINARY_OPS = new Set([
  '=', '==', '!=', '<', '>',
  '-eq', '-ne', '-gt', '-ge', '-lt', '-le',
  '-nt', '-ot', '-ef',
]);
const INT_OPS = new Set(['-eq', '-ne', '-gt', '-ge', '-lt', '-le']);

export function evaluateTestTokens(tokens: string[], opts: TestExprOptions = {}): boolean {
  const extended = opts.extended ?? false;
  const unaryOps = extended ? new Set([...UNARY_OPS, '-o']) : UNARY_OPS;
  const binaryOps = extended ? new Set([...BINARY_OPS, '=~']) : BINARY_OPS;
  const andOp = extended ? '&&' : '-a';
  const orOp = extended ? '||' : '-o';

  let pos = 0;
  const peek = (): string | undefined => tokens[pos];

  function evalUnary(op: string, v: string): boolean {
    switch (op) {
      case '-z': return v === '';
      case '-n': return v !== '';
      case '-v':
      case '-R': {
        if (/^\d+$/.test(v)) return (opts.args?.length ?? 0) >= parseInt(v, 10) && parseInt(v, 10) >= 1;
        return !!opts.vars && Object.prototype.hasOwnProperty.call(opts.vars, v);
      }
      case '-o': return opts.options?.has(v) ?? false;
      case '-t': return /^[0-2]$/.test(v);
      default: break;
    }
    // Operadores de archivo: operando vacío nunca es válido
    // (resolvePath(cwd, "") daría el cwd: un directorio, engañoso).
    if (v === '') return false;
    const store = useTerminalStore.getState() as any;
    const resolved = resolvePath(store.cwd, v);
    const node = typeof store.getNodeResolved === 'function' ? store.getNodeResolved(resolved) : store.getNode(resolved);
    const rawNode = store.getNode(resolved);
    const mode: string | undefined = node?.permissions?.mode;
    switch (op) {
      case '-e':
      case '-a': return node !== null;
      case '-f': return node?.type === '-';
      case '-d': return node?.type === 'd';
      case '-b': return node?.type === 'b';
      case '-c': return node?.type === 'c';
      case '-L':
      case '-h': return rawNode?.type === 'l';
      case '-p': return node?.type === 'p';
      case '-S': return node?.type === 's';
      case '-s': return node ? (node.type === '-' ? (node.content?.length ?? 0) > 0 : true) : false;
      case '-r': return node ? canRead(node.permissions, store.user) : false;
      case '-w': return node ? canWrite(node.permissions, store.user) : false;
      case '-x': return node ? canExecute(node.permissions, store.user) : false;
      case '-O': return node?.permissions?.owner === store.user;
      case '-G': return node?.permissions?.group === (store.effectiveGroup ?? 'usuarios');
      case '-k': return !!mode && (mode[8] === 't' || mode[8] === 'T');
      case '-N': return !!node && (node.mtime ?? 0) > (node.atime ?? 0);
      default: return v !== '';
    }
  }

  function evalBinary(a: string, op: string, b: string): boolean {
    if (op === '-nt' || op === '-ot' || op === '-ef') {
      if (a === '' || b === '') return false;
      const store = useTerminalStore.getState() as any;
      const get = (p: string) =>
        (typeof store.getNodeResolved === 'function' ? store.getNodeResolved(resolvePath(store.cwd, p)) : null) ??
        store.getNode(resolvePath(store.cwd, p));
      const na = get(a);
      const nb = get(b);
      if (op === '-ef') return !!na && !!nb && na.inode === nb.inode;
      const ta = na?.mtime ?? 0;
      const tb = nb?.mtime ?? 0;
      return op === '-nt' ? ta > tb : ta < tb;
    }
    if (INT_OPS.has(op)) {
      // En bash un operando no entero es error (exit 2): acá falso pedagógico.
      if (!/^-?\d+$/.test(a) || !/^-?\d+$/.test(b)) return false;
      const x = parseInt(a, 10);
      const y = parseInt(b, 10);
      switch (op) {
        case '-eq': return x === y;
        case '-ne': return x !== y;
        case '-gt': return x > y;
        case '-ge': return x >= y;
        case '-lt': return x < y;
        default: return x <= y;
      }
    }
    if (extended && op === '=~') {
      try {
        return new RegExp(b).test(a);
      } catch {
        return false;
      }
    }
    if (extended && (op === '==' || op === '!=')) {
      const matched = globToRegExp(b).test(a);
      return op === '==' ? matched : !matched;
    }
    switch (op) {
      case '=':
      case '==': return a === b;
      case '!=': return a !== b;
      case '<': return a < b;
      case '>': return a > b;
      default: return false;
    }
  }

  function parsePrimary(): boolean {
    if (pos >= tokens.length) return false;
    const tok = tokens[pos];
    if (unaryOps.has(tok) && pos + 1 < tokens.length) {
      const operand = tokens[pos + 1];
      pos += 2;
      return evalUnary(tok, operand);
    }
    if (pos + 2 < tokens.length && binaryOps.has(tokens[pos + 1])) {
      const a = tok;
      const op = tokens[pos + 1];
      const b = tokens[pos + 2];
      pos += 3;
      return evalBinary(a, op, b);
    }
    pos++;
    // `[ -d ]` sin operando (ej. var vacía SIN comillas): falso pedagógico.
    if (/^-[a-zA-Z]$/.test(tok)) return false;
    return tok !== '';
  }

  function parseUnary(): boolean {
    if (peek() === '!') {
      pos++;
      return !parseUnary();
    }
    if (peek() === '(') {
      pos++;
      const v = parseOr();
      if (peek() === ')') pos++;
      return v;
    }
    return parsePrimary();
  }

  function parseAnd(): boolean {
    let left = parseUnary();
    while (peek() === andOp) {
      pos++;
      const right = parseUnary();
      left = left && right;
    }
    return left;
  }

  function parseOr(): boolean {
    let left = parseAnd();
    while (peek() === orOp) {
      pos++;
      const right = parseAnd();
      left = left || right;
    }
    return left;
  }

  if (tokens.length === 0) return false;
  return parseOr();
}
