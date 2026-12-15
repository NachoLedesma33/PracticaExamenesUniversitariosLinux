import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';
import { canRead } from '../access';
import { pathErrorKind, PATH_ERROR_MESSAGES } from '../path-error';

/**
 * Fase 5 — `sed` del simulador.
 * Soporta: direcciones (n, $, /re/, rangos, first~step, !), comandos
 * s///[gpnI], d, p, =, q, y///, a/i/c (una línea o bloque a\ multilínea
 * terminado en línea con solo '\'; c por rango imprime una vez) y grupos { }.
 * BRE por defecto (GNU fiel: \( \) \| \+ \? \{n,m\} son operadores);
 * con -E/-r el patrón se interpreta como ERE. Opciones: -n, -i[.suf],
 * -e SCRIPT (repetible), -f ARCHIVO, --in-place[=suf].
 * Sin spec en flag-policy (exento): el parser parte `-i.suf` en flags
 * sueltos y acá se reconstruye el sufijo; además el script puede empezar
 * con caracteres que parecerían opciones.
 */

type Addr =
  | { kind: 'line'; n: number }
  | { kind: 'last' }
  | { kind: 'regex'; re: RegExp }
  | { kind: 'step'; first: number; step: number }
  | { kind: 'plus'; n: number };

interface AddrSpec {
  addr1?: Addr;
  addr2?: Addr;
  negated: boolean;
  inRange: boolean;
  rangeEndLine?: number;
}

type SedCmd =
  | { kind: 's'; addr: AddrSpec; jsPattern: string; replacement: string; global: boolean; nth?: number; print: boolean; ignoreCase: boolean }
  | { kind: 'y'; addr: AddrSpec; from: string[]; to: string[] }
  | { kind: 'd' | 'p' | 'eq' | 'q'; addr: AddrSpec; quitCode?: number }
  | { kind: 'a' | 'i' | 'c'; addr: AddrSpec; text: string }
  | { kind: 'group'; addr: AddrSpec; subs: SedCmd[] };

const POSIX_CLASSES: Record<string, string> = {
  alpha: 'A-Za-z', digit: '0-9', alnum: 'A-Za-z0-9', space: ' \\t\\n\\r\\f\\v',
  upper: 'A-Z', lower: 'a-z', xdigit: 'A-Fa-f0-9', blank: ' \\t',
  punct: '!-/:-@\\[-`{-~', cntrl: '\\x00-\\x1f\\x7f', graph: '!-~', print: ' -~', word: 'A-Za-z0-9_',
};

function escapeLiteralChar(ch: string): string {
  return /[.*+?^${}()|[\]\\]/.test(ch) ? '\\' + ch : ch;
}

/** Convierte el interior de una clase [...] (con [:clase:] POSIX) a clase JS. */
function convertClass(raw: string): string {
  let out = '';
  let i = 0;
  if (raw.startsWith('^')) { out += '^'; i = 1; }
  while (i < raw.length) {
    if (raw.startsWith('[:', i)) {
      const end = raw.indexOf(':]', i + 2);
      if (end !== -1) {
        const name = raw.slice(i + 2, end).replace(/^\^/, '');
        const neg = raw.slice(i + 2, end).startsWith('^');
        const mapped = POSIX_CLASSES[name];
        if (mapped && !neg) { out += mapped; i = end + 2; continue; }
      }
    }
    const c = raw[i] ?? '';
    if (c === '\\' && i + 1 < raw.length) {
      const n = raw[i + 1] ?? '';
      if (n === 'n') out += '\\n';
      else if (n === 't') out += '\\t';
      else if (n === 'r') out += '\\r';
      else out += '\\' + n;
      i += 2;
      continue;
    }
    out += c === ']' ? '\\]' : c;
    i++;
  }
  return '[' + out + ']';
}

/** BRE (extended=false) o ERE -> fuente RegExp JS. */
function toJsPattern(pattern: string, extended: boolean): string {
  let out = '';
  let i = 0;
  while (i < pattern.length) {
    const c = pattern[i] ?? '';
    if (c === '\\' && i + 1 < pattern.length) {
      const n = pattern[i + 1] ?? '';
      i += 2;
      if (!extended && (n === '(' || n === ')' || n === '|' || n === '+' || n === '?' || n === '{' || n === '}')) {
        out += n;
      } else if (n === '<') out += '(?<![A-Za-z0-9_])(?=[A-Za-z0-9_])';
      else if (n === '>') out += '(?<=[A-Za-z0-9_])(?![A-Za-z0-9_])';
      else if (n === 'w') out += '[A-Za-z0-9_]';
      else if (n === 'W') out += '[^A-Za-z0-9_]';
      else if (n === 's') out += '[ \\t]';
      else if (n === 'S') out += '[^ \\t]';
      else if (n === 'b') out += '\\b';
      else if (n === 'n') out += '\\n';
      else if (n === 't') out += '\\t';
      else if (n === 'r') out += '\\r';
      else if (/[0-9]/.test(n)) out += '\\' + n;
      else out += escapeLiteralChar(n);
      continue;
    }
    if (c === '[') {
      // Localizar el cierre respetando ] inicial y escapes.
      let j = i + 1;
      if (pattern[j] === '^') j++;
      if (pattern[j] === ']') j++;
      while (j < pattern.length && pattern[j] !== ']') {
        if (pattern[j] === '\\') j++;
        j++;
      }
      if (j >= pattern.length) { out += '\\['; i++; continue; }
      out += convertClass(pattern.slice(i + 1, j));
      i = j + 1;
      continue;
    }
    if (!extended && '()|+?{}'.includes(c)) { out += '\\' + c; i++; continue; }
    if (c === '^') {
      out += (out === '' || out.endsWith('(') || out.endsWith('|')) ? '^' : '\\^';
      i++; continue;
    }
    if (c === '$') {
      const rest = pattern.slice(i + 1);
      const atEnd = rest === '' || rest.startsWith('\\)') || rest.startsWith(')') || rest.startsWith('\\|') || rest.startsWith('|');
      out += atEnd ? '$' : '\\$';
      i++; continue;
    }
    out += c;
    i++;
  }
  return out;
}

function testAddr(addr: Addr, text: string, lineNo: number, isLast: boolean): boolean {
  switch (addr.kind) {
    case 'line': return lineNo === addr.n;
    case 'last': return isLast;
    case 'regex': return addr.re.test(text);
    case 'step': return addr.step === 0 ? lineNo === addr.first : lineNo >= addr.first && (lineNo - addr.first) % addr.step === 0;
    case 'plus': return false;
  }
}

function matchSpec(spec: AddrSpec, text: string, lineNo: number, isLast: boolean): boolean {
  if (!spec.addr1) return true;
  if (!spec.addr2) return testAddr(spec.addr1, text, lineNo, isLast);
  const a2 = spec.addr2;
  if (!spec.inRange) {
    if (!testAddr(spec.addr1, text, lineNo, isLast)) return false;
    spec.inRange = true;
    if (a2.kind === 'line' && lineNo >= a2.n) spec.inRange = false;
    else if (a2.kind === 'last' && isLast) spec.inRange = false;
    else if (a2.kind === 'plus') {
      spec.rangeEndLine = lineNo + a2.n;
      if (a2.n === 0) spec.inRange = false;
    } else if (a2.kind === 'step' && testAddr(a2, text, lineNo, isLast)) spec.inRange = false;
    // regex de fin: no se prueba en la misma línea que disparó el rango
    return true;
  }
  if (a2.kind === 'line' && lineNo >= a2.n) spec.inRange = false;
  else if (a2.kind === 'last' && isLast) spec.inRange = false;
  else if (a2.kind === 'plus' && spec.rangeEndLine !== undefined && lineNo >= spec.rangeEndLine) spec.inRange = false;
  else if (a2.kind === 'regex' && testAddr(a2, text, lineNo, isLast)) spec.inRange = false;
  else if (a2.kind === 'step' && testAddr(a2, text, lineNo, isLast)) spec.inRange = false;
  return true;
}

function resetRanges(cmds: SedCmd[]): void {
  for (const cmd of cmds) {
    cmd.addr.inRange = false;
    cmd.addr.rangeEndLine = undefined;
    if (cmd.kind === 'group') resetRanges(cmd.subs);
  }
}

function unescapeY(raw: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i] ?? '';
    if (c === '\\' && i + 1 < raw.length) {
      const n = raw[++i] ?? '';
      out.push(n === 'n' ? '\n' : n === 't' ? '\t' : n === 'r' ? '\r' : n);
    } else out.push(c);
  }
  return out;
}

class SedParser {
  private pos = 0;
  private lastJsPattern = '';
  private readonly s: string;
  private readonly extended: boolean;
  constructor(s: string, extended: boolean) {
    this.s = s;
    this.extended = extended;
  }

  parse(): SedCmd[] {
    return this.parseList(false);
  }

  private peek(): string {
    return this.s[this.pos] ?? '';
  }

  private skipSep(): void {
    while (this.pos < this.s.length && ' \t;\n'.includes(this.s[this.pos] ?? '')) this.pos++;
  }

  private skipSpaces(): void {
    while (this.s[this.pos] === ' ' || this.s[this.pos] === '\t') this.pos++;
  }

  private readDelimited(delim: string): string {
    let out = '';
    let inClass = false;
    while (this.pos < this.s.length) {
      const c = this.s[this.pos] ?? '';
      if (c === '\\' && this.pos + 1 < this.s.length) {
        out += c + (this.s[this.pos + 1] ?? '');
        this.pos += 2;
        continue;
      }
      if (!inClass && c === '[') {
        inClass = true;
        out += c; this.pos++;
        if (this.peek() === '^') { out += '^'; this.pos++; }
        if (this.peek() === ']') { out += ']'; this.pos++; }
        continue;
      }
      if (inClass) {
        out += c; this.pos++;
        if (c === ']') inClass = false;
        continue;
      }
      if (c === delim) { this.pos++; return out; }
      if (c === '\n') break;
      out += c; this.pos++;
    }
    throw new Error('sed: expresión inválida: no se encontró el delimitador de cierre');
  }

  private makeRegex(raw: string): RegExp {
    const js = toJsPattern(raw, this.extended);
    this.lastJsPattern = js;
    try {
      return new RegExp(js);
    } catch {
      throw new Error(`sed: expresión regular inválida: /${raw}/`);
    }
  }

  private parseAddrPart(): Addr | null {
    this.skipSpaces();
    const c = this.peek();
    if (/[0-9]/.test(c)) {
      let num = '';
      while (/[0-9]/.test(this.peek())) { num += this.peek(); this.pos++; }
      const n = parseInt(num, 10);
      if (this.peek() === '~') {
        this.pos++;
        let step = '';
        while (/[0-9]/.test(this.peek())) { step += this.peek(); this.pos++; }
        return { kind: 'step', first: n, step: parseInt(step || '0', 10) };
      }
      return { kind: 'line', n };
    }
    if (c === '$') { this.pos++; return { kind: 'last' }; }
    if (c === '/') {
      this.pos++;
      const raw = this.readDelimited('/');
      return { kind: 'regex', re: this.makeRegex(raw) };
    }
    if (c === '\\' && this.pos + 1 < this.s.length) {
      // Forma GNU \cREc como dirección.
      const delim = this.s[this.pos + 1] ?? '';
      this.pos += 2;
      const raw = this.readDelimited(delim);
      return { kind: 'regex', re: this.makeRegex(raw) };
    }
    return null;
  }

  private readTextCommand(): string {
    // a/i/c: forma bloque GNU (a\ <LF> texto... <LF> \): varias líneas hasta
    // una línea que contiene solo '\', o el fin del script. Los espacios
    // iniciales se quitan salvo escape con backslash (\␣ / \<tab>).
    if (this.peek() === '\\' && this.s[this.pos + 1] === '\n') {
      this.pos += 2;
      const lines: string[] = [];
      while (this.pos < this.s.length) {
        let line = '';
        while (this.pos < this.s.length && this.peek() !== '\n') { line += this.peek(); this.pos++; }
        if (this.peek() === '\n') this.pos++;
        if (line === '\\') break;
        if (line.startsWith('\\ ') || line.startsWith('\\\t')) line = line.slice(1);
        else line = line.replace(/^[ \t]+/, '');
        lines.push(line);
      }
      return lines.join('\n');
    }
    let t = '';
    if (this.peek() === '\\') {
      this.pos++;
      if (this.peek() === ' ') this.pos++;
    } else {
      this.skipSpaces();
    }
    while (this.pos < this.s.length && this.peek() !== '\n') { t += this.peek(); this.pos++; }
    return t;
  }

  private parseList(stopAtBrace: boolean): SedCmd[] {
    const cmds: SedCmd[] = [];
    for (;;) {
      this.skipSep();
      if (this.pos >= this.s.length) break;
      if (this.peek() === '}') {
        if (stopAtBrace) { this.pos++; break; }
        throw new Error("sed: expresión inválida: '}' sin '{'");
      }
      const addr1 = this.parseAddrPart();
      let addr2: Addr | undefined;
      if (addr1) {
        this.skipSpaces();
        if (this.peek() === ',') this.pos++;
        this.skipSpaces();
        if (this.peek() === '~') {
          this.pos++;
          let num = '';
          while (/[0-9]/.test(this.peek())) { num += this.peek(); this.pos++; }
          addr2 = { kind: 'plus', n: parseInt(num || '0', 10) };
        } else {
          const save = this.pos;
          const a2 = this.parseAddrPart();
          if (a2) addr2 = a2;
          else this.pos = save;
        }
      }
      this.skipSpaces();
      let negated = false;
      if (this.peek() === '!') { negated = true; this.pos++; this.skipSpaces(); }
      const addr: AddrSpec = { addr1: addr1 ?? undefined, addr2, negated, inRange: false };
      const cmdChar = this.peek();
      if (!cmdChar) {
        if (addr1) throw new Error('sed: expresión inválida: falta el comando tras la dirección');
        break;
      }
      switch (cmdChar) {
        case 's': {
          this.pos++;
          const delim = this.peek();
          if (!delim || delim === '\n' || delim === '\\') throw new Error('sed: expresión inválida en el comando s');
          this.pos++;
          const rawPattern = this.readDelimited(delim);
          const replacement = this.readDelimited(delim);
          let global = false;
          let print = false;
          let ignoreCase = false;
          let nth: number | undefined;
          while (/[0-9a-zA-Z]/.test(this.peek())) {
            const f = this.peek();
            this.pos++;
            if (/[0-9]/.test(f)) nth = (nth ?? 0) * 10 + parseInt(f, 10);
            else if (f === 'g') global = true;
            else if (f === 'p') print = true;
            else if (f === 'i' || f === 'I') ignoreCase = true;
            else throw new Error(`sed: opción desconocida '${f}' en el comando s`);
          }
          let jsPattern: string;
          if (rawPattern === '') {
            if (!this.lastJsPattern) throw new Error('sed: patrón vacío sin expresión previa (s//)');
            jsPattern = this.lastJsPattern;
          } else {
            jsPattern = toJsPattern(rawPattern, this.extended);
            this.lastJsPattern = jsPattern;
          }
          try { new RegExp(jsPattern, ignoreCase ? 'i' : ''); }
          catch { throw new Error(`sed: expresión regular inválida: ${rawPattern}`); }
          cmds.push({ kind: 's', addr, jsPattern, replacement, global, nth, print, ignoreCase });
          break;
        }
        case 'y': {
          this.pos++;
          const delim = this.peek();
          if (!delim || delim === '\n' || delim === '\\') throw new Error('sed: expresión inválida en el comando y');
          this.pos++;
          const from = unescapeY(this.readDelimited(delim));
          const to = unescapeY(this.readDelimited(delim));
          if (from.length !== to.length) throw new Error("sed: los strings de 'y' tienen distinto tamaño");
          cmds.push({ kind: 'y', addr, from, to });
          break;
        }
        case 'd': this.pos++; cmds.push({ kind: 'd', addr }); break;
        case 'p': this.pos++; cmds.push({ kind: 'p', addr }); break;
        case '=': this.pos++; cmds.push({ kind: 'eq', addr }); break;
        case 'q': {
          this.pos++;
          let num = '';
          while (/[0-9]/.test(this.peek())) { num += this.peek(); this.pos++; }
          cmds.push({ kind: 'q', addr, quitCode: num ? parseInt(num, 10) : undefined });
          break;
        }
        case 'a': case 'i': case 'c': {
          this.pos++;
          const text = this.readTextCommand();
          cmds.push({ kind: cmdChar, addr, text });
          break;
        }
        case '{': {
          this.pos++;
          const subs = this.parseList(true);
          cmds.push({ kind: 'group', addr, subs });
          break;
        }
        default:
          throw new Error(`sed: comando desconocido '${cmdChar}'`);
      }
    }
    return cmds;
  }
}

function expandReplacement(repl: string, m: RegExpExecArray): string {
  let out = '';
  let mode: 'none' | 'upper' | 'lower' = 'none';
  let nextCase: 'none' | 'upper' | 'lower' = 'none';
  const emit = (str: string): void => {
    for (const ch of str) {
      let c = ch;
      if (nextCase === 'upper') { c = c.toUpperCase(); nextCase = 'none'; }
      else if (nextCase === 'lower') { c = c.toLowerCase(); nextCase = 'none'; }
      else if (mode === 'upper') c = c.toUpperCase();
      else if (mode === 'lower') c = c.toLowerCase();
      out += c;
    }
  };
  for (let i = 0; i < repl.length; i++) {
    const c = repl[i] ?? '';
    if (c === '&') { emit(m[0] ?? ''); continue; }
    if (c === '\\') {
      const n = repl[i + 1];
      if (n === undefined) { emit('\\'); break; }
      i++;
      if (/[0-9]/.test(n)) emit(m[parseInt(n, 10)] ?? '');
      else if (n === 'n') emit('\n');
      else if (n === 't') emit('\t');
      else if (n === 'r') emit('\r');
      else if (n === 'l') nextCase = 'lower';
      else if (n === 'u') nextCase = 'upper';
      else if (n === 'L') mode = 'lower';
      else if (n === 'U') mode = 'upper';
      else if (n === 'E') { mode = 'none'; nextCase = 'none'; }
      else emit(n);
      continue;
    }
    emit(c);
  }
  return out;
}

function applySubstitution(
  cmd: Extract<SedCmd, { kind: 's' }>,
  text: string,
): { text: string; substituted: boolean } {
  const re = new RegExp(cmd.jsPattern, (cmd.ignoreCase ? 'i' : '') + 'g');
  let result = '';
  let offset = 0;
  let count = 0;
  let substituted = false;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    count++;
    const should = cmd.nth === undefined
      ? (cmd.global || count === 1)
      : (cmd.global ? count >= cmd.nth : count === cmd.nth);
    result += text.slice(offset, m.index);
    if (should) {
      result += expandReplacement(cmd.replacement, m);
      substituted = true;
    } else {
      result += m[0];
    }
    offset = m.index + m[0].length;
    if (m[0].length === 0) re.lastIndex = m.index + 1;
    if (!cmd.global && cmd.nth === undefined && count >= 1) break;
    if (!cmd.global && cmd.nth !== undefined && count >= cmd.nth) break;
  }
  result += text.slice(offset);
  return { text: result, substituted };
}

interface ProcessResult {
  /** Líneas del archivo/salida principal (con -i: contenido editado). */
  lines: string[];
  /** Impresiones p/= (solo separadas con -i). */
  immediate: string[];
  quit: boolean;
  quitCode?: number;
}

function processText(text: string, cmds: SedCmd[], suppress: boolean, inplace: boolean): ProcessResult {
  const rawLines = text === '' ? [] : text.split('\n');
  if (rawLines.length > 0 && rawLines[rawLines.length - 1] === '') rawLines.pop();
  const lines: string[] = [];
  const immediate: string[] = [];
  const immediateOut = inplace ? immediate : lines;
  let quit = false;
  let quitCode: number | undefined;

  // Fines de rango para `c` con dirección doble: última línea de cada corrida
  // contigua que matchea la dirección (simulando la spec sobre el texto original).
  const rangeEnds = new Map<SedCmd, Set<number>>();
  const collectRangeEnds = (list: SedCmd[]): void => {
    for (const cmd of list) {
      if (cmd.kind === 'group') collectRangeEnds(cmd.subs);
      if (cmd.kind !== 'c' || !cmd.addr.addr2 || cmd.addr.negated) continue;
      const clone: AddrSpec = { addr1: cmd.addr.addr1, addr2: cmd.addr.addr2, negated: false, inRange: false };
      const ends = new Set<number>();
      let prevMatched = false;
      for (let li2 = 0; li2 < rawLines.length; li2++) {
        const m = matchSpec(clone, rawLines[li2] ?? '', li2 + 1, li2 === rawLines.length - 1);
        if (!m && prevMatched) ends.add(li2); // transición matched->no: la anterior (li2) es fin
        prevMatched = m;
      }
      if (prevMatched && rawLines.length > 0) ends.add(rawLines.length);
      rangeEnds.set(cmd, ends);
    }
  };
  collectRangeEnds(cmds);

  for (let li = 0; li < rawLines.length; li++) {
    const lineNo = li + 1;
    const isLast = li === rawLines.length - 1;
    const state = {
      current: rawLines[li] ?? '',
      deleted: false,
      changed: null as string[] | null,
      quit: false,
      quitCode: undefined as number | undefined,
    };
    const inserts: string[] = [];
    const appends: string[] = [];
    const flushInserts = (): void => {
      if (inserts.length > 0) { lines.push(...inserts); inserts.length = 0; }
    };
    const emitImmediate = (txt: string): void => {
      flushInserts();
      immediateOut.push(...txt.split('\n'));
    };

    const execList = (list: SedCmd[]): void => {
      for (const cmd of list) {
        if (state.deleted || state.changed !== null || state.quit) return;
        let matched = matchSpec(cmd.addr, state.current, lineNo, isLast);
        if (cmd.addr.negated) matched = !matched;
        if (!matched) continue;
        switch (cmd.kind) {
          case 's': {
            const r = applySubstitution(cmd, state.current);
            state.current = r.text;
            if (r.substituted && cmd.print) emitImmediate(state.current);
            break;
          }
          case 'y': {
            const map = new Map<string, string>();
            cmd.from.forEach((ch, idx) => map.set(ch, cmd.to[idx] ?? ch));
            state.current = Array.from(state.current).map((ch) => map.get(ch) ?? ch).join('');
            break;
          }
          case 'p': emitImmediate(state.current); break;
          case 'eq': emitImmediate(String(lineNo)); break;
          case 'd': state.deleted = true; return;
          case 'q': state.quit = true; state.quitCode = cmd.quitCode; return;
          case 'a': appends.push(...cmd.text.split('\n')); break;
          case 'i': inserts.push(...cmd.text.split('\n')); break;
          case 'c': {
            // Con rango (sin negar): el texto se imprime UNA sola vez, al
            // final del rango (GNU); líneas intermedias se suprimen.
            const ends = cmd.addr.addr2 && !cmd.addr.negated ? rangeEnds.get(cmd) : undefined;
            state.changed = ends ? (ends.has(lineNo) ? cmd.text.split('\n') : []) : cmd.text.split('\n');
            return;
          }
          case 'group': execList(cmd.subs); break;
        }
      }
    };

    execList(cmds);
    flushInserts();
    if (state.changed !== null) lines.push(...state.changed);
    else if (!state.deleted && !suppress) lines.push(...state.current.split('\n'));
    lines.push(...appends);
    if (state.quit) {
      quit = true;
      quitCode = state.quitCode;
      break;
    }
  }
  return { lines, immediate, quit, quitCode };
}

function readInputFile(store: ReturnType<typeof useTerminalStore.getState>, arg: string):
  { content: string } | { error: string } {
  const resolved = resolvePath(store.cwd, arg);
  const node = store.getNodeResolved(resolved);
  if (!node) {
    const kind = pathErrorKind(store, resolved, arg) ?? 'ENOENT';
    return { error: `sed: ${arg}: ${PATH_ERROR_MESSAGES[kind]}` };
  }
  if (node.type === 'd') return { error: `sed: ${arg}: Es un directorio` };
  if (!canRead(node.permissions)) return { error: `sed: ${arg}: Permission denied` };
  return { content: node.content ?? '' };
}

export const sedCmd: CommandHandler = {
  name: 'sed',
  execute: (args, flags, stdin) => {
    const store = useTerminalStore.getState();
    let suppress = false;
    let extended = false;
    let inplaceSuffix: string | null = null;
    const scripts: string[] = [];
    const scriptFiles: string[] = [];
    let argIdx = 0;
    const takeArg = (): string | undefined => args[argIdx++];

    const KNOWN_VALUELESS = 'nErefsuq';
    for (let fi = 0; fi < flags.length; fi++) {
      const token = flags[fi] ?? '';
      if (token === '-n' || token === '--quiet' || token === '--silent') suppress = true;
      else if (token === '-E' || token === '-r' || token === '--regexp-extended' || token === '--extended-regexp') extended = true;
      else if (token === '-i' || token === '--in-place') {
        inplaceSuffix = '';
        // Reconstruir sufijo pegado: -i.bak llega como [-i,-.,-b,-a,-k];
        // -ibak llega como [-i,-b,-a,-k] (si la letra sigue no es opción conocida).
        const letters: string[] = [];
        let j = fi + 1;
        while (j < flags.length) {
          const nf = flags[j] ?? '';
          if (!nf.startsWith('-') || nf.startsWith('--') || nf.length !== 2) break;
          const ch = nf[1] ?? '';
          if (letters.length === 0) {
            if (ch === '.') { letters.push(ch); j++; continue; }
            if (!KNOWN_VALUELESS.includes(ch)) { letters.push(ch); j++; continue; }
            break;
          }
          letters.push(ch); j++;
        }
        if (letters.length > 0) { inplaceSuffix = letters.join(''); fi = j - 1; }
      } else if (token.startsWith('--in-place=')) inplaceSuffix = token.slice('--in-place='.length);
      else if (token === '-e' || token === '--expression') {
        const v = takeArg();
        if (v === undefined) return { stdout: '', stderr: `sed: la opción '${token}' necesita un argumento`, exitCode: 1 };
        scripts.push(v);
      } else if (token.startsWith('--expression=')) scripts.push(token.slice('--expression='.length));
      else if (token === '-f' || token === '--file') {
        const v = takeArg();
        if (v === undefined) return { stdout: '', stderr: `sed: la opción '${token}' necesita un argumento`, exitCode: 1 };
        scriptFiles.push(v);
      } else if (token.startsWith('--file=')) scriptFiles.push(token.slice('--file='.length));
      else if (token === '-s' || token === '--separate' || token === '-u' || token === '--binary') {
        // Aceptadas sin efecto visible (acá ya se procesa por archivo).
      } else {
        return { stdout: '', stderr: `sed: opción no reconocida '${token}'`, exitCode: 1 };
      }
    }

    for (const sf of scriptFiles) {
      const r = readInputFile(store, sf);
      if ('error' in r) return { stdout: '', stderr: r.error, exitCode: 1 };
      scripts.push(r.content);
    }

    if (scripts.length === 0) {
      const first = takeArg();
      if (first === undefined) {
        return { stdout: '', stderr: 'sed: falta el SCRIPT (uso: sed [-i] [-n] SCRIPT [ARCHIVO]...)', exitCode: 1 };
      }
      scripts.push(first);
    }
    const files = args.slice(argIdx);
    const inplace = inplaceSuffix !== null;

    let cmds: SedCmd[];
    try {
      cmds = new SedParser(scripts.join('\n'), extended).parse();
    } catch (e) {
      return { stdout: '', stderr: e instanceof Error ? e.message : 'sed: expresión inválida', exitCode: 1 };
    }

    if (inplace && files.length === 0) {
      return { stdout: '', stderr: 'sed: la opción -i necesita al menos un archivo', exitCode: 1 };
    }

    const errors: string[] = [];
    const outChunks: string[] = [];
    let exitCode = 0;
    let quitSeen = false;

    const runOnText = (text: string): ProcessResult => processText(text, cmds, suppress, inplace);

    if (files.length === 0) {
      const r = runOnText(stdin ?? '');
      if (r.lines.length > 0) outChunks.push(r.lines.join('\n') + '\n');
      if (r.immediate.length > 0) outChunks.push(r.immediate.join('\n') + '\n');
      if (r.quit) exitCode = r.quitCode ?? 0;
    } else {
      for (const file of files) {
        if (quitSeen) break;
        if (file === '-') {
          if (inplace) {
            errors.push("sed: no se puede usar -i con '-'");
            exitCode = 1;
            continue;
          }
          resetRanges(cmds);
          const r = runOnText(stdin ?? '');
          if (r.lines.length > 0) outChunks.push(r.lines.join('\n') + '\n');
          if (r.immediate.length > 0) outChunks.push(r.immediate.join('\n') + '\n');
          if (r.quit) { quitSeen = true; exitCode = r.quitCode ?? 0; }
          continue;
        }
        const read = readInputFile(store, file);
        if ('error' in read) {
          errors.push(read.error);
          exitCode = 1;
          continue;
        }
        const resolved = resolvePath(store.cwd, file);
        resetRanges(cmds);
        const r = runOnText(read.content);
        if (inplace) {
          if (r.immediate.length > 0) outChunks.push(r.immediate.join('\n') + '\n');
          if (inplaceSuffix) {
            const backupOk = store.createFile(resolved + inplaceSuffix, read.content);
            if (!backupOk) {
              errors.push(`sed: no se pudo crear la copia en '${file}${inplaceSuffix}': Permission denied`);
              exitCode = 1;
              continue;
            }
          }
          const fileText = r.lines.length > 0 ? r.lines.join('\n') + '\n' : '';
          const written = store.createFile(resolved, fileText);
          if (!written) {
            errors.push(`sed: no se pudo escribir en '${file}': Permission denied`);
            exitCode = 1;
          }
        } else {
          if (r.lines.length > 0) outChunks.push(r.lines.join('\n') + '\n');
          if (r.immediate.length > 0) outChunks.push(r.immediate.join('\n') + '\n');
        }
        if (r.quit) { quitSeen = true; exitCode = r.quitCode ?? 0; }
      }
    }

    return { stdout: outChunks.join(''), stderr: errors.join('\n'), exitCode };
  },
};
