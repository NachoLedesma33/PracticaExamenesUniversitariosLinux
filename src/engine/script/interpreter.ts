import { executeCommand } from '../executor';
import { expandText, defaultVars, evalArithmetic, globToRegExp, expandGlobs, type ExpandContext } from '../expansion';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath, canRead, canWrite, canExecute } from '../../utils';

export interface ScriptOptions {
  scriptName: string;
  args: string[];
  inputQueue?: string[];
  /** Si true, `read` sin líneas en cola pausa la ejecución (modo interactivo). */
  interactive?: boolean;
}

export interface ScriptResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  vars: Record<string, string>;
  /** true si la ejecución quedó esperando un `read` (solo con interactive). */
  paused?: boolean;
  /** Prompt del `read` que espera entrada (para mostrarlo en la UI). */
  pausedPrompt?: string;
}

type Stmt =
  | { kind: 'simple'; text: string }
  | { kind: 'if'; branches: { cond: string; body: Stmt[] }[]; elseBody: Stmt[] | null }
  | { kind: 'for'; varName: string; words: string; body: Stmt[] }
  | { kind: 'while'; cond: string; body: Stmt[]; until: boolean }
  | { kind: 'case'; subject: string; arms: { patterns: string[]; body: Stmt[] }[] };

class FlowSignal {
  type: 'break' | 'continue' | 'exit';
  code: number;
  constructor(type: 'break' | 'continue' | 'exit', code = 0) {
    this.type = type;
    this.code = code;
  }
}

/** Señal interna: el script interactivo llegó a un `read` y espera una línea. */
class PauseForInput extends Error {
  prompt: string;
  constructor(prompt: string) {
    super('pause-for-input');
    this.prompt = prompt;
  }
}

interface Ctx {
  vars: Record<string, string>;
  args: string[];
  scriptName: string;
  inputQueue: string[];
  stdout: string[];
  stderr: string[];
  lastExitCode: number;
  steps: number;
  subDepth: number;
  /** true cuando un `read` se quedó sin líneas (EOF de stdin). */
  readEOF: boolean;
  interactive: boolean;
}

const MAX_STEPS = 10000;

// ---------- utilidades de texto ----------
function stripComment(line: string): string {
  let quote: string | null = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote) { if (c === quote) quote = null; continue; }
    if (c === "'" || c === '"') { quote = c; continue; }
    if (c === '#' && (i === 0 || /\s/.test(line[i - 1]))) return line.slice(0, i).trimEnd();
  }
  return line;
}

function splitWords(s: string): string[] {
  const out: string[] = [];
  let cur = '';
  // Un token entrecomillado vacío ("") también es un token: sin esto,
  // `[ -z "$var" ]` con var vacía perdía el operando.
  let hasToken = false;
  let quote: string | null = null;
  let parens = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quote) {
      if (c === quote) quote = null;
      else cur += c;
      continue;
    }
    if (c === "'" || c === '"') { quote = c; hasToken = true; continue; }
    if (c === '(') { parens++; cur += c; hasToken = true; continue; }
    if (c === ')') { parens = Math.max(0, parens - 1); cur += c; hasToken = true; continue; }
    if (/\s/.test(c) && parens === 0) {
      if (hasToken) { out.push(cur); cur = ''; hasToken = false; }
      continue;
    }
    cur += c;
    hasToken = true;
  }
  if (hasToken) out.push(cur);
  return out;
}

function logicalLines(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = stripComment(raw).trim();
    if (!line || line.startsWith('#!')) continue;
    // separar ; then / ; do / ; … conservando ;; de case
    let cur = '';
    let quote: string | null = null;
    let parens = 0;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (quote) { cur += c; if (c === quote) quote = null; continue; }
      if (c === "'" || c === '"') { quote = c; cur += c; continue; }
      if (c === '(') parens++;
      else if (c === ')') parens = Math.max(0, parens - 1);
      if (c === ';' && parens === 0) {
        if (line[i + 1] === ';') { cur += ';;'; i++; continue; }
        if (cur.trim()) out.push(cur.trim());
        cur = '';
        continue;
      }
      cur += c;
    }
    if (cur.trim()) out.push(cur.trim());
  }
  return out;
}

// ---------- parser a AST ----------
const TERMINATORS = new Set(['fi', 'done', 'esac', 'else', 'elif', 'then', 'do']);

function firstWord(s: string): string { return s.split(/\s+/)[0] ?? ''; }

function parseBlock(lines: string[], start: number, stopWords: string[]): { stmts: Stmt[]; next: number; stopLine: string | null } {
  const stmts: Stmt[] = [];
  let i = start;
  while (i < lines.length) {
    const line = lines[i];
    const w = firstWord(line);
    if (stopWords.includes(w)) return { stmts, next: i, stopLine: line };
    if (TERMINATORS.has(w)) return { stmts, next: i, stopLine: line };

    if (w === 'if') {
      const branches: { cond: string; body: Stmt[] }[] = [];
      let elseBody: Stmt[] | null = null;
      let cond = line.replace(/^if\s+/, '').trim();
      i++;
      if (i < lines.length && firstWord(lines[i]) === 'then') i++;
      let part = parseBlock(lines, i, ['elif', 'else', 'fi']);
      branches.push({ cond, body: part.stmts });
      i = part.next;
      while (i < lines.length && firstWord(lines[i]) === 'elif') {
        cond = lines[i].replace(/^elif\s+/, '').trim();
        i++;
        if (i < lines.length && firstWord(lines[i]) === 'then') i++;
        part = parseBlock(lines, i, ['elif', 'else', 'fi']);
        branches.push({ cond, body: part.stmts });
        i = part.next;
      }
      if (i < lines.length && firstWord(lines[i]) === 'else') {
        i++;
        part = parseBlock(lines, i, ['fi']);
        elseBody = part.stmts;
        i = part.next;
      }
      if (i < lines.length && firstWord(lines[i]) === 'fi') i++;
      stmts.push({ kind: 'if', branches, elseBody });
      continue;
    }

    if (w === 'while' || w === 'until') {
      const until = w === 'until';
      const cond = line.replace(/^(while|until)\s+/, '').trim();
      i++;
      if (i < lines.length && firstWord(lines[i]) === 'do') i++;
      const part = parseBlock(lines, i, ['done']);
      stmts.push({ kind: 'while', cond, body: part.stmts, until });
      i = part.next;
      if (i < lines.length && firstWord(lines[i]) === 'done') i++;
      continue;
    }

    if (w === 'for') {
      const m = line.match(/^for\s+([A-Za-z_][A-Za-z0-9_]*)(?:\s+in\s+(.*))?$/);
      const varName = m?.[1] ?? '_';
      const words = m?.[2] ?? '"$@"';
      i++;
      if (i < lines.length && firstWord(lines[i]) === 'do') i++;
      const part = parseBlock(lines, i, ['done']);
      stmts.push({ kind: 'for', varName, words, body: part.stmts });
      i = part.next;
      if (i < lines.length && firstWord(lines[i]) === 'done') i++;
      continue;
    }

    if (w === 'case') {
      const subject = line.replace(/^case\s+/, '').replace(/\s+in\s*$|\s+in$/, '').trim();
      i++;
      const arms: { patterns: string[]; body: Stmt[] }[] = [];
      while (i < lines.length && firstWord(lines[i]) !== 'esac') {
        const pline = lines[i];
        const pm = pline.match(/^\(?\s*([^)]*)\)\s*(.*)$/);
        if (!pm) { i++; continue; }
        const patterns = pm[1].split('|').map((p) => p.trim()).filter(Boolean);
        const rest = pm[2].trim().replace(/;;\s*$/, '').trim();
        const bodyLines: string[] = [];
        if (rest && rest !== ';;') bodyLines.push(rest);
        i++;
        while (i < lines.length && firstWord(lines[i]) !== 'esac') {
          const l = lines[i];
          if (isCasePatternLine(l, bodyLines)) break;
          if (l.endsWith(';;')) {
            const before = l.slice(0, -2).trim();
            if (before) bodyLines.push(before);
            i++;
            break;
          }
          bodyLines.push(l);
          i++;
        }
        const parsed = parseBlock(bodyLines, 0, []);
        arms.push({ patterns, body: parsed.stmts });
      }
      if (i < lines.length) i++; // esac
      stmts.push({ kind: 'case', subject, arms });
      continue;
    }

    stmts.push({ kind: 'simple', text: line });
    i++;
  }
  return { stmts, next: i, stopLine: null };
}

function isCasePatternLine(l: string, bodyLinesSoFar: string[]): boolean {
  if (bodyLinesSoFar.length === 0) return false;
  const idx = l.indexOf(')');
  if (idx <= 0) return false;
  const pre = l.slice(0, idx).trim().replace(/^\(/, '').trim();
  // patrón: sin espacios (1, *, *.txt, a|b); un comando tiene espacio tras el verbo
  return pre.length > 0 && !/\s/.test(pre) && pre.length <= 40;
}

// ---------- expansión ----------
function expandCtx(ctx: Ctx): ExpandContext {
  return { vars: ctx.vars, args: ctx.args, scriptName: ctx.scriptName, lastExitCode: ctx.lastExitCode };
}

function execSub(ctx: Ctx, cmd: string): string {
  if (ctx.subDepth >= 5) return '';
  ctx.subDepth++;
  try {
    // keepQuotes: el comando interno conserva sus comillas para que el parser
    // del executor las interprete (p. ej. `tr -s ' '` no debe perder el arg `' '`).
    const innerExpanded = expandText(cmd, expandCtx(ctx), (c) => execSub(ctx, c), true);
    const r = executeCommand(innerExpanded, { skipStringExpansion: true });
    return r.stdout + (r.stderr && r.exitCode !== 0 && !r.stdout ? r.stderr : '');
  } finally {
    ctx.subDepth--;
  }
}

function expand(ctx: Ctx, s: string): string {
  return expandText(s, expandCtx(ctx), (c) => execSub(ctx, c));
}

function tick(ctx: Ctx): void {
  ctx.steps++;
  if (ctx.steps > MAX_STEPS) throw new FlowSignal('exit', 1);
}

// ---------- test / [ ] ----------
function evalTest(ctx: Ctx, raw: string): number {
  // keepQuotes: "$var" vacía debe llegar como token vacío (para -z/-n/=),
  // no evaporarse; splitWords quita las comillas conservando el token.
  const expanded = expandText(raw, expandCtx(ctx), (c) => execSub(ctx, c), true);
  const tokens = splitWords(expanded);
  let t = tokens;
  if (t[0] === 'test') t = t.slice(1);
  else if (t[0] === '[') { t = t.slice(1); if (t[t.length - 1] === ']') t = t.slice(0, -1); }

  const tree = (expr: string[]): boolean => {
    if (expr.length === 0) return false;
    if (expr[0] === '!') return !tree(expr.slice(1));
    // -a (and) / -o (or) dentro de []
    const ai = expr.indexOf('-a');
    if (ai > 0) return tree(expr.slice(0, ai)) && tree(expr.slice(ai + 1));
    const oi = expr.indexOf('-o');
    if (oi > 0) return tree(expr.slice(0, oi)) || tree(expr.slice(oi + 1));
    if (expr.length === 1) {
      // `[ -d ]` sin operando (ej. var vacía sin comillas): falso a efectos pedagógicos
      if (/^-[a-zA-Z]$/.test(expr[0])) return false;
      return expr[0] !== '';
    }
    if (expr.length === 2) {
      const [op, v] = expr;
      // Operando vacío: -z es verdadero; el resto (incl. -f/-d/…) falso.
      // (resolvePath(cwd, "") daría el cwd: un directorio, engañoso.)
      if (v === '') return op === '-z';
      const store = useTerminalStore.getState() as any;
      const resolved = resolvePath(store.cwd, v);
      const node = typeof store.getNodeResolved === 'function' ? store.getNodeResolved(resolved) : store.getNode(resolved);
      const rawNode = store.getNode(resolved);
      switch (op) {
        case '-e': return node !== null;
        case '-f': return node?.type === '-';
        case '-d': return node?.type === 'd';
        case '-b': return node?.type === 'b';
        case '-c': return node?.type === 'c';
        case '-L': case '-h': return rawNode?.type === 'l';
        case '-p': return node?.type === 'p';
        case '-S': return node?.type === 's';
        case '-s': return node ? (node.type === '-' ? (node.content?.length ?? 0) > 0 : true) : false;
        case '-r': return node ? canRead(node.permissions, store.user) : false;
        case '-w': return node ? canWrite(node.permissions, store.user) : false;
        case '-x': return node ? canExecute(node.permissions, store.user) : false;
        case '-O': return node?.permissions?.owner === store.user;
        case '-G': return node?.permissions?.group === (store.effectiveGroup ?? 'usuarios');
        case '-z': return v === '';
        case '-n': return v !== '';
        default: return v !== '';
      }
    }
    if (expr.length === 3) {
      const [a, op, b] = expr;
      const store = useTerminalStore.getState() as any;
      if (op === '-nt' || op === '-ot' || op === '-ef') {
        if (a === '' || b === '') return false;
        const na = store.getNode(resolvePath(store.cwd, a));
        const nb = store.getNode(resolvePath(store.cwd, b));
        if (op === '-ef') return !!na && !!nb && na.inode === nb.inode;
        const ta = na?.mtime ?? 0; const tb = nb?.mtime ?? 0;
        return op === '-nt' ? ta > tb : ta < tb;
      }
      const intOps = ['-eq', '-ne', '-gt', '-ge', '-lt', '-le'];
      if (intOps.includes(op)) {
        const x = parseInt(a, 10) || 0; const y = parseInt(b, 10) || 0;
        switch (op) {
          case '-eq': return x === y;
          case '-ne': return x !== y;
          case '-gt': return x > y;
          case '-ge': return x >= y;
          case '-lt': return x < y;
          case '-le': return x <= y;
        }
      }
      if (op === '=' || op === '==') return a === b;
      if (op === '!=') return a !== b;
      if (op === '<') return a < b;
      if (op === '>') return a > b;
      return false;
    }
    return expr.filter(Boolean).length > 0;
  };
  return tree(t) ? 0 : 1;
}

// ---------- ejecución de sentencias simples ----------
function runSimple(ctx: Ctx, rawLine: string): number {
  tick(ctx);
  let line = rawLine.trim();
  if (!line) return 0;

  let negate = false;
  if (line.startsWith('! ') || line === '!') { negate = true; line = line.slice(1).trim(); }

  // dividir && / || de alto nivel
  const smart = splitTopLogic(line);
  if (smart.length > 1) {
    let code = ctx.lastExitCode;
    for (const seg of smart) {
      if (seg.op === '&&' && code !== 0) break;
      if (seg.op === '||' && code === 0) break;
      code = runSimple(ctx, seg.text);
    }
    ctx.lastExitCode = negate ? (code === 0 ? 1 : 0) : code;
    return ctx.lastExitCode;
  }

  const finish = (code: number) => {
    const c = negate ? (code === 0 ? 1 : 0) : code;
    ctx.lastExitCode = c;
    return c;
  };

  // asignaciones y declare/export
  const assign = line.match(/^(?:(export|declare)\s+(?:-[a-zA-Z]+\s+)?)?([A-Za-z_][A-Za-z0-9_]*)=(.*)$/s);
  if (assign && !/\s=/.test(line.slice(0, line.indexOf('=')))) {
    const value = expand(ctx, assign[3]).trim();
    ctx.vars[assign[2]] = value;
    return finish(0);
  }
  const declareNoAssign = line.match(/^(?:export|declare)\s+(?:-[a-zA-Z]+\s+)?([A-Za-z_][A-Za-z0-9_]*)$/);
  if (declareNoAssign) return finish(0);
  if (/^(export|declare)\s/.test(line)) {
    // export A=1 B=2
    for (const part of line.replace(/^(export|declare)\s+(?:-[a-zA-Z]+\s+)?/, '').split(/\s+/)) {
      const m = part.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
      if (m) ctx.vars[m[1]] = expand(ctx, m[2]);
    }
    return finish(0);
  }

  const w0 = firstWord(line);
  if (w0 === 'exit') {
    const n = parseInt(splitWords(expand(ctx, line))[1] ?? '', 10);
    throw new FlowSignal('exit', Number.isFinite(n) ? n : ctx.lastExitCode);
  }
  if (w0 === 'break') throw new FlowSignal('break');
  if (w0 === 'continue') throw new FlowSignal('continue');
  if (w0 === 'true' || w0 === ':') return finish(0);
  if (w0 === 'false') return finish(1);
  if (w0 === 'shift') {
    if (ctx.args.length > 0) ctx.args.shift();
    return finish(0);
  }
  if (w0 === 'test' || w0 === '[') return finish(evalTest(ctx, line));
  if (w0 === 'read') {
    const parts = splitWords(line);
    let prompt = '';
    let varName = 'REPLY';
    let idx = 1;
    while (idx < parts.length) {
      const p = parts[idx];
      if (p === '-p') { prompt = parts[idx + 1] ?? ''; idx += 2; }
      else if (p.startsWith('-')) idx++;
      else { varName = p; idx++; }
    }
    // El prompt puede venir entrecomillado con espacios: recuperar del texto crudo
    const pm = line.match(/-p\s+("[^"]*"|'[^']*'|\S+)/);
    if (pm) prompt = expand(ctx, pm[1].replace(/^["']|["']$/g, ''));
    if (prompt) ctx.stdout.push(prompt);
    if (ctx.interactive && ctx.inputQueue.length === 0) {
      throw new PauseForInput(prompt);
    }
    const val = ctx.inputQueue.shift();
    const eof = val === undefined;
    if (eof) ctx.readEOF = true;
    ctx.vars[varName] = val ?? '';
    // Igual que bash: EOF (sin líneas) -> exit 1; línea vacía -> exit 0.
    return finish(eof ? 1 : 0);
  }
  if (w0 === 'return') {
    const n = parseInt(splitWords(expand(ctx, line))[1] ?? '', 10);
    throw new FlowSignal('exit', Number.isFinite(n) ? n : 0);
  }

  // keepQuotes: el parser del executor interpreta las comillas (si se quitan
  // antes, un `|` entrecomillado se vuelve pipeline y `\n` pierde la barra).
  const expandedLine = expandText(line, expandCtx(ctx), (c) => execSub(ctx, c), true);
  const r = executeCommand(expandedLine, { skipStringExpansion: true });
  if (r.stdout) ctx.stdout.push(r.stdout);
  if (r.stderr) ctx.stderr.push(r.stderr.endsWith('\n') ? r.stderr : r.stderr + '\n');
  return finish(r.exitCode);
}

function splitTopLogic(s: string): { text: string; op: '&&' | '||' | null }[] {
  const parts: { text: string; op: '&&' | '||' | null }[] = [];
  let cur = '';
  let quote: string | null = null;
  let depth = 0;
  let pending: '&&' | '||' | null = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quote) { cur += c; if (c === quote) quote = null; continue; }
    if (c === "'" || c === '"') { quote = c; cur += c; continue; }
    if (c === '(') depth++;
    else if (c === ')') depth = Math.max(0, depth - 1);
    if (depth === 0 && c === '&' && s[i + 1] === '&') { parts.push({ text: cur.trim(), op: pending }); cur = ''; pending = '&&'; i++; continue; }
    if (depth === 0 && c === '|' && s[i + 1] === '|') { parts.push({ text: cur.trim(), op: pending }); cur = ''; pending = '||'; i++; continue; }
    cur += c;
  }
  if (cur.trim()) parts.push({ text: cur.trim(), op: pending });
  return parts.filter((p) => p.text.length > 0);
}

// ---------- ejecución de bloques ----------
function execBlock(ctx: Ctx, stmts: Stmt[]): void {
  for (const s of stmts) execStmt(ctx, s);
}

function execStmt(ctx: Ctx, s: Stmt): void {
  switch (s.kind) {
    case 'simple': runSimple(ctx, s.text); return;
    case 'if': {
      for (const br of s.branches) {
        if (runSimple(ctx, br.cond) === 0) { execBlock(ctx, br.body); ctx.lastExitCode = ctx.lastExitCode; return; }
      }
      if (s.elseBody) execBlock(ctx, s.elseBody);
      return;
    }
    case 'for': {
      // "$@" / "$*" solos: un token por argumento (no la unión con espacios).
      const trimmedWords = s.words.trim();
      let words: string[];
      if (trimmedWords === '"$@"' || trimmedWords === '"$*"') {
        words = [...ctx.args];
      } else {
        const expandedWords = expandText(s.words, expandCtx(ctx), (c) => execSub(ctx, c), true);
        words = splitWords(expandedWords);
      }
      if (words.length === 0 && !s.words.includes('$@') && !s.words.includes('$*')) words = [];
      words = expandGlobs(words, words.map(() => false));
      for (const w of words) {
        tick(ctx);
        ctx.vars[s.varName] = w;
        try { execBlock(ctx, s.body); }
        catch (e) { if (e instanceof FlowSignal && e.type === 'break') break; if (e instanceof FlowSignal && e.type === 'continue') continue; throw e; }
      }
      return;
    }
    case 'while': {
      for (;;) {
        tick(ctx);
        const eofBeforeCond = ctx.readEOF;
        const code = runSimple(ctx, s.cond);
        const enter = s.until ? code !== 0 : code === 0;
        if (!enter) break;
        try { execBlock(ctx, s.body); }
        catch (e) { if (e instanceof FlowSignal && e.type === 'break') break; if (e instanceof FlowSignal && e.type === 'continue') continue; throw e; }
        // Sin entrada restante, otro `read` solo repetiría EOF: cortar el loop
        // (en una terminal real esto sería un menú esperando para siempre).
        if (!eofBeforeCond && ctx.readEOF) break;
      }
      return;
    }
    case 'case': {
      const subject = expand(ctx, s.subject).trim();
      for (const arm of s.arms) {
        const hit = arm.patterns.some((p) => {
          const pat = expand(ctx, p.trim());
          return globToRegExp(pat).test(subject);
        });
        if (hit) {
          try { execBlock(ctx, arm.body); }
          catch (e) { if (e instanceof FlowSignal && (e.type === 'break' || e.type === 'continue')) throw e; throw e; }
          break;
        }
      }
      return;
    }
  }
}

export function runScriptText(text: string, opts: ScriptOptions): ScriptResult {
  const store = useTerminalStore.getState() as any;
  const lines = logicalLines(text);
  const parsed = parseBlock(lines, 0, []);
  const ctx: Ctx = {
    vars: { ...defaultVars(), ...(store?.shellVars ?? {}) },
    args: [...opts.args],
    scriptName: opts.scriptName,
    inputQueue: [...(opts.inputQueue ?? [])],
    stdout: [],
    stderr: [],
    lastExitCode: 0,
    steps: 0,
    subDepth: 0,
    readEOF: false,
    interactive: opts.interactive ?? false,
  };
  let exitCode = 0;
  let paused = false;
  let pausedPrompt = '';
  try {
    execBlock(ctx, parsed.stmts);
    exitCode = ctx.lastExitCode;
  } catch (e) {
    if (e instanceof PauseForInput) {
      paused = true;
      pausedPrompt = e.prompt;
      exitCode = ctx.lastExitCode;
    } else if (e instanceof FlowSignal) {
      exitCode = e.type === 'exit' ? e.code : ctx.lastExitCode;
    } else {
      ctx.stderr.push(`bash: error interno: ${(e as Error)?.message ?? e}\n`);
      exitCode = 1;
    }
  }
  if (!paused && ctx.steps > MAX_STEPS) {
    ctx.stderr.push('bash: bucle infinito detectado (límite de pasos alcanzado)\n');
    exitCode = 1;
  }
  return { stdout: ctx.stdout.join(''), stderr: ctx.stderr.join(''), exitCode, vars: { ...ctx.vars }, paused, pausedPrompt };
}

export { evalArithmetic };
