import { executeCommand } from '../executor';
import { expandText, defaultVars, evalArithmetic, globToRegExp, expandGlobs, type ExpandContext } from '../expansion';
import { evaluateTestTokens } from '../test-expr';
import { useTerminalStore } from '../../store/useTerminalStore';

export interface ScriptOptions {
  scriptName: string;
  args: string[];
  inputQueue?: string[];
  /** Si true, `read` sin líneas en cola pausa la ejecución (modo interactivo). */
  interactive?: boolean;
  /** Opciones de shell iniciales (p. ej. ['xtrace'] heredadas de un `source`). */
  initialOptions?: string[];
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
  /** Opciones de shell al terminar (`set -x` → 'xtrace', etc.). */
  options?: string[];
}

type Stmt =
  | { kind: 'simple'; text: string; line: number }
  | { kind: 'if'; branches: { cond: string; body: Stmt[]; line: number }[]; elseBody: Stmt[] | null; line: number }
  | { kind: 'for'; varName: string; words: string; body: Stmt[]; line: number }
  | { kind: 'while'; cond: string; body: Stmt[]; until: boolean; line: number }
  | { kind: 'case'; subject: string; arms: { patterns: string[]; body: Stmt[] }[]; line: number };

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
  /** Opciones de shell activas (set -o / set -e...), para `[[ -o nombre ]]`. */
  options: Set<string>;
  /** Variables declaradas enteras (`declare -i`): se evalúan como aritmética al asignar. */
  intVars: Set<string>;
  /** Variables de solo lectura (`declare -r`). */
  readonlyVars: Set<string>;
  /** PID del último trabajo lanzado con `&` ($!). */
  lastBgPid?: number;
  bgCounter: number;
  /** Línea del fuente en ejecución (para $LINENO). */
  lineNo: number;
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

interface SrcLine { text: string; line: number }

/**
 * Estado al final de `s`: comilla abierta (si hay) y continuación `\<salto>`
 * pendiente. Una línea física no termina la línea lógica si queda una comilla
 * abierta (`sed '2a\<LF>...\'`, awk multilínea) o un backslash al final.
 */
function endLineState(s: string): { quote: string | null; continuation: boolean } {
  let quote: string | null = null;
  let escaped = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (escaped) { escaped = false; continue; }
    if (c === '\\' && quote !== "'") { escaped = true; continue; }
    if (quote) { if (c === quote) quote = null; continue; }
    if (c === "'" || c === '"') { quote = c; continue; }
    if (c === '#' && (i === 0 || /[\s;|&()]/.test(s[i - 1] ?? ''))) {
      const nl = s.indexOf('\n', i);
      if (nl < 0) return { quote: null, continuation: false };
      i = nl;
    }
  }
  return { quote, continuation: escaped };
}

function logicalLines(text: string): SrcLine[] {
  const out: SrcLine[] = [];
  const rawLines = text.split(/\r?\n/);
  let buf = '';
  let startLn = 0;
  let pending = false;

  const flushLogical = (): void => {
    const line = stripComment(buf).trim();
    buf = '';
    pending = false;
    if (!line || line.startsWith('#!')) return;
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
        if (cur.trim()) out.push({ text: cur.trim(), line: startLn + 1 });
        cur = '';
        continue;
      }
      cur += c;
    }
    if (cur.trim()) out.push({ text: cur.trim(), line: startLn + 1 });
  };

  for (let ln = 0; ln < rawLines.length; ln++) {
    const raw = rawLines[ln] ?? '';
    if (!pending) { buf = raw; startLn = ln; pending = true; }
    else buf += raw;
    const st = endLineState(buf);
    if (st.quote !== null || st.continuation) {
      if (st.continuation) buf = buf.slice(0, -1); // \<salto>: se elimina el backslash
      else buf += '\n'; // salto literal dentro de comillas
      continue;
    }
    flushLogical();
  }
  if (pending) flushLogical();
  return out;
}

// ---------- parser a AST ----------
const TERMINATORS = new Set(['fi', 'done', 'esac', 'else', 'elif', 'then', 'do']);

function firstWord(s: string): string { return s.split(/\s+/)[0] ?? ''; }

function parseBlock(lines: SrcLine[], start: number, stopWords: string[]): { stmts: Stmt[]; next: number; stopLine: string | null } {
  const stmts: Stmt[] = [];
  let i = start;
  // `then <stmt>` / `do <stmt>` / `else <stmt>` en la misma línea: el resto
  // queda como primera sentencia del cuerpo en vez de descartarse.
  const consumeKeyword = (kwLength: number): void => {
    const rest = lines[i].text.slice(kwLength).trim();
    if (rest) lines[i] = { ...lines[i], text: rest };
    else i++;
  };
  while (i < lines.length) {
    const line = lines[i].text;
    const lineNo = lines[i].line;
    const w = firstWord(line);
    if (stopWords.includes(w)) return { stmts, next: i, stopLine: line };
    if (TERMINATORS.has(w)) return { stmts, next: i, stopLine: line };

    if (w === 'if') {
      const branches: { cond: string; body: Stmt[]; line: number }[] = [];
      let elseBody: Stmt[] | null = null;
      let cond = line.replace(/^if\s+/, '').trim();
      i++;
      if (i < lines.length && firstWord(lines[i].text) === 'then') consumeKeyword(4);
      let part = parseBlock(lines, i, ['elif', 'else', 'fi']);
      branches.push({ cond, body: part.stmts, line: lineNo });
      i = part.next;
      while (i < lines.length && firstWord(lines[i].text) === 'elif') {
        const elifLine = lines[i].line;
        cond = lines[i].text.replace(/^elif\s+/, '').trim();
        i++;
        if (i < lines.length && firstWord(lines[i].text) === 'then') consumeKeyword(4);
        part = parseBlock(lines, i, ['elif', 'else', 'fi']);
        branches.push({ cond, body: part.stmts, line: elifLine });
        i = part.next;
      }
      if (i < lines.length && firstWord(lines[i].text) === 'else') {
        consumeKeyword(4);
        part = parseBlock(lines, i, ['fi']);
        elseBody = part.stmts;
        i = part.next;
      }
      if (i < lines.length && firstWord(lines[i].text) === 'fi') i++;
      stmts.push({ kind: 'if', branches, elseBody, line: lineNo });
      continue;
    }

    if (w === 'while' || w === 'until') {
      const until = w === 'until';
      const cond = line.replace(/^(while|until)\s+/, '').trim();
      i++;
      if (i < lines.length && firstWord(lines[i].text) === 'do') consumeKeyword(2);
      const part = parseBlock(lines, i, ['done']);
      stmts.push({ kind: 'while', cond, body: part.stmts, until, line: lineNo });
      i = part.next;
      if (i < lines.length && firstWord(lines[i].text) === 'done') i++;
      continue;
    }

    if (w === 'for') {
      const m = line.match(/^for\s+([A-Za-z_][A-Za-z0-9_]*)(?:\s+in\s+(.*))?$/);
      const varName = m?.[1] ?? '_';
      const words = m?.[2] ?? '"$@"';
      i++;
      if (i < lines.length && firstWord(lines[i].text) === 'do') consumeKeyword(2);
      const part = parseBlock(lines, i, ['done']);
      stmts.push({ kind: 'for', varName, words, body: part.stmts, line: lineNo });
      i = part.next;
      if (i < lines.length && firstWord(lines[i].text) === 'done') i++;
      continue;
    }

    if (w === 'case') {
      const subject = line.replace(/^case\s+/, '').replace(/\s+in\s*$|\s+in$/, '').trim();
      i++;
      const arms: { patterns: string[]; body: Stmt[] }[] = [];
      while (i < lines.length && firstWord(lines[i].text) !== 'esac') {
        const pline = lines[i].text;
        const plineNo = lines[i].line;
        const pm = pline.match(/^\(?\s*([^)]*)\)\s*(.*)$/);
        if (!pm) { i++; continue; }
        const patterns = pm[1].split('|').map((p) => p.trim()).filter(Boolean);
        const rest = pm[2].trim().replace(/;;\s*$/, '').trim();
        const bodyLines: SrcLine[] = [];
        if (rest && rest !== ';;') bodyLines.push({ text: rest, line: plineNo });
        i++;
        let caseDepth = 0;
        while (i < lines.length && (caseDepth > 0 || firstWord(lines[i].text) !== 'esac')) {
          const l = lines[i].text;
          // `case` anidado: sus patrones/esac pertenecen al cuerpo, no cortan esta rama
          if (caseDepth === 0 && isCasePatternLine(l, bodyLines)) break;
          if (firstWord(l) === 'case') caseDepth++;
          else if (firstWord(l) === 'esac' && caseDepth > 0) caseDepth--;
          if (caseDepth === 0 && l.endsWith(';;')) {
            const before = l.slice(0, -2).trim();
            if (before) bodyLines.push({ text: before, line: lines[i].line });
            i++;
            break;
          }
          bodyLines.push({ text: l, line: lines[i].line });
          i++;
        }
        const parsed = parseBlock(bodyLines, 0, []);
        arms.push({ patterns, body: parsed.stmts });
      }
      if (i < lines.length) i++; // esac
      stmts.push({ kind: 'case', subject, arms, line: lineNo });
      continue;
    }

    stmts.push({ kind: 'simple', text: line, line: lineNo });
    i++;
  }
  return { stmts, next: i, stopLine: null };
}

function isCasePatternLine(l: string, bodyLinesSoFar: SrcLine[]): boolean {
  if (bodyLinesSoFar.length === 0) return false;
  const idx = l.indexOf(')');
  if (idx <= 0) return false;
  const pre = l.slice(0, idx).trim().replace(/^\(/, '').trim();
  // patrón: sin espacios (1, *, *.txt, a|b); un comando tiene espacio tras el verbo
  return pre.length > 0 && !/\s/.test(pre) && pre.length <= 40;
}

// ---------- expansión ----------
function expandCtx(ctx: Ctx): ExpandContext {
  return { vars: ctx.vars, args: ctx.args, scriptName: ctx.scriptName, lastExitCode: ctx.lastExitCode, lastBgPid: ctx.lastBgPid, lineNo: ctx.lineNo };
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

// ---------- test / [ ] / [[ ]] ----------
function evalTest(ctx: Ctx, raw: string): number {
  // keepQuotes: "$var" vacía debe llegar como token vacío (para -z/-n/=),
  // no evaporarse; splitWords quita las comillas conservando el token.
  const expanded = expandText(raw, expandCtx(ctx), (c) => execSub(ctx, c), true);
  const tokens = splitWords(expanded);
  let t = tokens;
  if (t[0] === 'test') t = t.slice(1);
  else if (t[0] === '[') t = t.slice(1);
  // Cortar en el `]` de cierre o en un redirect (`[ ... ] 2>/dev/null`)
  const cutIdx = t.findIndex((tok) => tok === ']' || /^\d?>>?/.test(tok));
  if (cutIdx >= 0) t = t.slice(0, cutIdx);
  return evaluateTestTokens(t, { vars: ctx.vars, args: ctx.args, options: ctx.options }) ? 0 : 1;
}

function evalDoubleBracket(ctx: Ctx, raw: string): number {
  const end = raw.lastIndexOf(']]');
  const inner = end >= 2 ? raw.slice(2, end) : raw.slice(2);
  const expanded = expandText(inner, expandCtx(ctx), (c) => execSub(ctx, c), true);
  const tokens = splitWords(expanded);
  return evaluateTestTokens(tokens, { extended: true, vars: ctx.vars, args: ctx.args, options: ctx.options }) ? 0 : 1;
}

const SET_LETTER_OPTIONS: Record<string, string> = {
  e: 'errexit', x: 'xtrace', u: 'nounset', a: 'allexport', b: 'notify',
  f: 'noglob', h: 'hashall', m: 'monitor', C: 'noclobber', H: 'histexpand',
  k: 'keyword', t: 'onecmd', v: 'verbose', B: 'braceexpand', E: 'errtrace',
  p: 'privileged', T: 'functrace',
};

/** Registra opciones de `set -o nombre` / `set ±e ±x ...` / `set -euo pipefail` para `[[ -o ]]`. */
function applySetOptions(ctx: Ctx, line: string): void {
  const toks = splitWords(line).slice(1);
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t === '--') break;
    if (t === '-o' || t === '+o') {
      const name = toks[i + 1];
      if (name) {
        if (t[0] === '-') ctx.options.add(name);
        else ctx.options.delete(name);
        i++;
      }
      continue;
    }
    if (/^[-+][a-zA-Z]+$/.test(t)) {
      const enable = t[0] === '-';
      const letters = t.slice(1);
      for (let j = 0; j < letters.length; j++) {
        const ch = letters[j];
        if (ch === 'o') {
          // -o siempre es la última letra del grupo: el nombre viene después
          const name = toks[i + 1];
          if (name) {
            if (enable) ctx.options.add(name);
            else ctx.options.delete(name);
            i++;
          }
          continue;
        }
        const name = SET_LETTER_OPTIONS[ch];
        if (!name) continue;
        if (enable) ctx.options.add(name);
        else ctx.options.delete(name);
      }
    }
  }
}

/** Índice del `)` que cierra el `(` en `openIdx` (respeta comillas), o -1. */
function matchingParen(s: string, openIdx: number): number {
  let depth = 0;
  let quote: string | null = null;
  for (let i = openIdx; i < s.length; i++) {
    const c = s[i];
    if (quote) { if (c === quote) quote = null; continue; }
    if (c === "'" || c === '"') { quote = c; continue; }
    if (c === '(') depth++;
    else if (c === ')') { depth--; if (depth === 0) return i; }
  }
  return -1;
}

function splitSemicolons(s: string): string[] {
  const parts: string[] = [];
  let cur = '';
  let quote: string | null = null;
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quote) { cur += c; if (c === quote) quote = null; continue; }
    if (c === "'" || c === '"') { quote = c; cur += c; continue; }
    if (c === '(') depth++;
    else if (c === ')') depth = Math.max(0, depth - 1);
    if (c === ';' && depth === 0) { parts.push(cur); cur = ''; continue; }
    cur += c;
  }
  if (cur) parts.push(cur);
  return parts;
}

// ---------- ejecución de sentencias simples ----------
function runSimple(ctx: Ctx, rawLine: string): number {
  tick(ctx);
  let line = rawLine.trim();
  if (!line) return 0;
  // $LINENO visible también vía aritmética ($((LINENO)) lee ctx.vars).
  ctx.vars.LINENO = String(ctx.lineNo);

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

  // set -x: trazar la sentencia YA expandida (+ $PS4) antes de ejecutarla.
  // Con sustitución de comandos no expandimos acá para no correrla dos veces.
  if (ctx.options.has('xtrace')) {
    const ps4 = ctx.vars.PS4 ?? '+ ';
    const shown = /`|\$\(/.test(line)
      ? line
      : expandText(line, expandCtx(ctx), (c) => execSub(ctx, c), true).trim();
    ctx.stderr.push(`${ps4}${shown}\n`);
  }

  // asignaciones y declare/export
  const assign = line.match(/^(?:(export|declare)\s+((?:-[a-zA-Z]+\s+)*))?([A-Za-z_][A-Za-z0-9_]*)=(.*)$/s);
  if (assign && !/\s=/.test(line.slice(0, line.indexOf('=')))) {
    const name = assign[3];
    const declFlags = assign[2] ?? '';
    if (assign[1] === 'declare') {
      if (declFlags.includes('-i')) ctx.intVars.add(name);
      if (declFlags.includes('-r')) ctx.readonlyVars.add(name);
    }
    if (ctx.readonlyVars.has(name) && assign[1] !== 'declare') {
      ctx.stderr.push(`bash: ${name}: variable de solo lectura\n`);
      return finish(1);
    }
    if (ctx.intVars.has(name) || declFlags.includes('-i')) {
      // declare -i: el RHS se evalúa como expresión aritmética (p. ej. n=$n+10)
      ctx.vars[name] = String(evalArithmetic(assign[4].replace(/["']/g, ''), ctx.vars));
    } else {
      // Entre comillas el valor se conserva tal cual (p. ej. PS4='>> ' con su
      // espacio final); sin comillas, como antes, se recorta.
      const rhs = assign[4].trim();
      const quoted = rhs.length >= 2 && (rhs.startsWith("'") || rhs.startsWith('"')) && rhs.endsWith(rhs[0]);
      ctx.vars[name] = quoted ? expand(ctx, assign[4]) : expand(ctx, assign[4]).trim();
    }
    return finish(0);
  }
  const declareNoAssign = line.match(/^(?:export|declare)\s+((?:-[a-zA-Z]+\s+)*)([A-Za-z_][A-Za-z0-9_]*)\s*$/);
  if (declareNoAssign) {
    if (line.startsWith('declare')) {
      if (declareNoAssign[1].includes('-i')) ctx.intVars.add(declareNoAssign[2]);
      if (declareNoAssign[1].includes('-r')) ctx.readonlyVars.add(declareNoAssign[2]);
    }
    return finish(0);
  }
  if (/^(export|declare)\s/.test(line)) {
    // export A=1 B=2 (con flags como declare -i A=1)
    const flagsPart = line.match(/^(?:export|declare)\s+((?:-[a-zA-Z]+\s+)*)/)?.[1] ?? '';
    for (const part of line.replace(/^(export|declare)\s+(?:-[a-zA-Z]+\s+)*/, '').split(/\s+/)) {
      const m = part.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
      if (m) {
        if (flagsPart.includes('-i')) { ctx.intVars.add(m[1]); ctx.vars[m[1]] = String(evalArithmetic(m[2].replace(/["']/g, ''), ctx.vars)); }
        else ctx.vars[m[1]] = expand(ctx, m[2]);
        if (flagsPart.includes('-r')) ctx.readonlyVars.add(m[1]);
      }
    }
    return finish(0);
  }
  if (firstWord(line) === 'unset') {
    for (const name of splitWords(line).slice(1)) {
      delete ctx.vars[name];
      ctx.intVars.delete(name);
      ctx.readonlyVars.delete(name);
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
  if (w0 === '[[') return finish(evalDoubleBracket(ctx, line));
  if (w0 === 'test' || w0 === '[') return finish(evalTest(ctx, line));
  if (w0 === 'set' && splitWords(line).length > 1) {
    applySetOptions(ctx, line);
    return finish(0);
  }
  if (w0 === 'read') {
    const parts = splitWords(line);
    let prompt = '';
    const varNames: string[] = [];
    let idx = 1;
    while (idx < parts.length) {
      const p = parts[idx];
      if (p === '-p') { prompt = parts[idx + 1] ?? ''; idx += 2; }
      else if (p.startsWith('-')) idx++;
      else { varNames.push(p); idx++; }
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
    if (varNames.length <= 1) {
      ctx.vars[varNames[0] ?? 'REPLY'] = val ?? '';
    } else {
      // read v1 v2 v3: reparte la línea por espacios; el resto va a la última
      const words = (val ?? '').split(/\s+/).filter((w) => w.length > 0);
      varNames.forEach((name, vi) => {
        ctx.vars[name] = vi < varNames.length - 1 ? (words[vi] ?? '') : words.slice(vi).join(' ');
      });
    }
    // Igual que bash: EOF (sin líneas) -> exit 1; línea vacía -> exit 0.
    return finish(eof ? 1 : 0);
  }
  if (w0 === 'return') {
    const n = parseInt(splitWords(expand(ctx, line))[1] ?? '', 10);
    throw new FlowSignal('exit', Number.isFinite(n) ? n : 0);
  }

  // Subshell: `(crontab -l 2>/dev/null; echo "$linea") | crontab -`
  if (line.startsWith('(')) {
    const close = matchingParen(line, 0);
    if (close > 0) {
      const inner = line.slice(1, close);
      const rest = line.slice(close + 1).trim();
      const savedVars = ctx.vars;
      const savedStdout = ctx.stdout;
      ctx.vars = { ...ctx.vars };
      ctx.stdout = [];
      let code = 0;
      for (const seg of splitSemicolons(inner)) {
        if (seg.trim()) code = runSimple(ctx, seg);
      }
      const captured = ctx.stdout.join('');
      ctx.vars = savedVars;
      ctx.stdout = savedStdout;
      if (!rest) {
        if (captured) ctx.stdout.push(captured);
        return finish(code);
      }
      if (rest.startsWith('|')) {
        const outer = expandText(rest.slice(1).trim(), expandCtx(ctx), (c) => execSub(ctx, c), true);
        const r = executeCommand(outer, { skipStringExpansion: true, stdin: captured });
        if (r.stdout) ctx.stdout.push(r.stdout);
        if (r.stderr) ctx.stderr.push(r.stderr.endsWith('\n') ? r.stderr : r.stderr + '\n');
        return finish(r.exitCode);
      }
      if (captured) ctx.stdout.push(captured);
      return finish(runSimple(ctx, rest));
    }
  }

  // Background (`cmd &`): se ejecuta igual y queda registrado en $!
  let execLine = line;
  let background = false;
  if (!execLine.endsWith('&&') && /(^|\s)&\s*$/.test(execLine)) {
    background = true;
    execLine = execLine.replace(/\s*&\s*$/, '');
  }

  // keepQuotes: el parser del executor interpreta las comillas (si se quitan
  // antes, un `|` entrecomillado se vuelve pipeline y `\n` pierde la barra).
  const expandedLine = expandText(execLine, expandCtx(ctx), (c) => execSub(ctx, c), true);
  const r = executeCommand(expandedLine, { skipStringExpansion: true });
  if (background) ctx.lastBgPid = 5000 + ++ctx.bgCounter;
  if (r.stdout) ctx.stdout.push(r.stdout);
  if (r.stderr) ctx.stderr.push(r.stderr.endsWith('\n') ? r.stderr : r.stderr + '\n');
  return finish(r.exitCode);
}

function splitTopLogic(s: string): { text: string; op: '&&' | '||' | null }[] {
  const parts: { text: string; op: '&&' | '||' | null }[] = [];
  let cur = '';
  let quote: string | null = null;
  let depth = 0;
  // Dentro de [[ ... ]] los && / || pertenecen a la condición, no separan comandos.
  let bracketDepth = 0;
  let pending: '&&' | '||' | null = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quote) { cur += c; if (c === quote) quote = null; continue; }
    if (c === "'" || c === '"') { quote = c; cur += c; continue; }
    if (c === '[' && s[i + 1] === '[') { bracketDepth++; cur += '[['; i++; continue; }
    if (bracketDepth > 0 && c === ']' && s[i + 1] === ']') { bracketDepth--; cur += ']]'; i++; continue; }
    if (c === '(') depth++;
    else if (c === ')') depth = Math.max(0, depth - 1);
    if (depth === 0 && bracketDepth === 0 && c === '&' && s[i + 1] === '&') { parts.push({ text: cur.trim(), op: pending }); cur = ''; pending = '&&'; i++; continue; }
    if (depth === 0 && bracketDepth === 0 && c === '|' && s[i + 1] === '|') { parts.push({ text: cur.trim(), op: pending }); cur = ''; pending = '||'; i++; continue; }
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
  ctx.lineNo = s.line;
  switch (s.kind) {
    case 'simple': runSimple(ctx, s.text); return;
    case 'if': {
      for (const br of s.branches) {
        ctx.lineNo = br.line;
        if (runSimple(ctx, br.cond) === 0) { execBlock(ctx, br.body); return; }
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
        ctx.lineNo = s.line;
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
  const store = useTerminalStore.getState();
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
    options: new Set<string>(opts.initialOptions ?? []),
    intVars: new Set<string>(),
    readonlyVars: new Set<string>(),
    bgCounter: 0,
    lineNo: 1,
  };
  let exitCode: number;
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
  return { stdout: ctx.stdout.join(''), stderr: ctx.stderr.join(''), exitCode, vars: { ...ctx.vars }, paused, pausedPrompt, options: [...ctx.options] };
}

export { evalArithmetic };
