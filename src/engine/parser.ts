export interface ParsedCommand {
  raw: string;
  name: string;
  args: string[];
  flags: string[];
  argQuoted?: boolean[];
  redirect?: {
    type: '>' | '>>';
    target: string;
  };
  inputRedirect?: string;
  stderrRedirect?: { type: '>' | '>>'; target: string } | 'merge';
}

interface Token {
  v: string;
  q: boolean;
  /** hubo caracteres de glob (* ? [) fuera de comillas: deben expandirse */
  glob?: boolean;
}

/** Comandos cuyas opciones son palabras completas: no se parten en flags por carácter. */
const WORD_OPTION_COMMANDS: Record<string, Set<string>> = {
  find: new Set([
    '-name', '-iname', '-type', '-perm', '-size', '-mtime', '-atime', '-ctime',
    '-inum', '-newer', '-maxdepth', '-mindepth', '-exec', '-execdir', '-ls',
    '-print', '-print0', '-gid', '-uid', '-user', '-group', '-empty',
    '-o', '-or', '-a', '-and', '-not', '-prune', '-delete', '-follow',
  ]),
};

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let current = '';
  let currentQuoted = false;
  let currentGlob = false;
  let inQuote: string | null = null;
  let escaped = false;

  const flush = () => {
    // currentQuoted con current vacío = argumento "" explícito: se conserva.
    if (current || currentQuoted) tokens.push({ v: current, q: currentQuoted, glob: currentGlob });
    current = '';
    currentQuoted = false;
    currentGlob = false;
  };

  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (escaped) {
      current += c;
      escaped = false;
      continue;
    }
    if (c === '\\' && !inQuote) {
      escaped = true;
      continue;
    }
    if (inQuote) {
      if (c === inQuote) {
        inQuote = null;
        currentQuoted = true;
      } else {
        current += c;
      }
      continue;
    }
    if (c === '"' || c === "'") {
      inQuote = c;
      currentQuoted = true;
      continue;
    }
    if (c === ' ' || c === '\t' || c === '\n' || c === '\r') {
      flush();
      continue;
    }
    // Operadores sin espacios: >, >>, <, 2>, 2>>, 2>&1, ;
    if (c === '>' || c === '<' || c === ';') {
      if (c === '>' && current === '2') {
        if (input.startsWith('>&1', i)) {
          tokens.push({ v: '2>&1', q: false });
          current = '';
          currentQuoted = false;
          i += 3;
          continue;
        }
        if (input[i + 1] === '>') {
          tokens.push({ v: '2>>', q: false });
          i++;
        } else {
          tokens.push({ v: '2>', q: false });
        }
        current = '';
        currentQuoted = false;
        continue;
      }
      flush();
      if (c === '>' && input[i + 1] === '>') {
        tokens.push({ v: '>>', q: false });
        i++;
      } else {
        tokens.push({ v: c, q: false });
      }
      continue;
    }
    if (c === '*' || c === '?' || c === '[') currentGlob = true;
    current += c;
  }
  if (escaped) current += '\\';
  flush();
  return tokens;
}

function splitOnPipe(input: string): string[] {
  const segments: string[] = [];
  let current = '';
  let inQuote: string | null = null;
  let depth = 0;

  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (inQuote) {
      current += c;
      if (c === inQuote) inQuote = null;
    } else if (c === '"' || c === "'") {
      current += c;
      inQuote = c;
    } else if (c === '(') {
      depth++;
      current += c;
    } else if (c === ')') {
      depth = Math.max(0, depth - 1);
      current += c;
    } else if (c === '|' && depth === 0) {
      if (input[i + 1] === '|') {
        current += '||';
        i++;
      } else {
        if (current.trim()) segments.push(current.trim());
        current = '';
      }
    } else {
      current += c;
    }
  }
  if (current.trim()) segments.push(current.trim());
  return segments;
}

function parseSingleCommand(input: string): ParsedCommand | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const tokens = tokenize(trimmed);
  if (tokens.length === 0) return null;

  const name = tokens[0].v;
  const args: string[] = [];
  const argQuoted: boolean[] = [];
  const flags: string[] = [];
  let redirect: { type: '>' | '>>'; target: string } | undefined;
  let inputRedirect: string | undefined;
  let stderrRedirect: ParsedCommand['stderrRedirect'];

  const wordOpts = WORD_OPTION_COMMANDS[name];
  let optionsEnded = false;

  const pushArg = (tok: Token) => {
    args.push(tok.v);
    // Glob solo se omite si sus caracteres estaban entrecomillados:
    // en `"$dir"/*` el `*` está fuera de comillas y debe expandir.
    argQuoted.push(tok.q && !tok.glob);
  };

  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i].v;
    const quoted = tokens[i].q;

    if (t === ';') break;

    if (optionsEnded) {
      pushArg(tokens[i]);
      continue;
    }

    // test / [: ningún token es flag ni redirect: los operadores (-f, =, <, >,
    // -gt, -3...) son argumentos en orden. Sin esto, -f iría a flags, ">" a
    // redirect y se perdería la estructura de la expresión.
    if (name === 'test' || name === '[') {
      pushArg(tokens[i]);
      continue;
    }

    if (t === '--' && !quoted) {
      optionsEnded = true;
    } else if (t === '>') {
      if (i + 1 < tokens.length) redirect = { type: '>', target: tokens[++i].v };
    } else if (t === '>>') {
      if (i + 1 < tokens.length) redirect = { type: '>>', target: tokens[++i].v };
    } else if (t === '<') {
      if (i + 1 < tokens.length) inputRedirect = tokens[++i].v;
    } else if (t === '2>' || t === '2>>') {
      if (i + 1 < tokens.length) stderrRedirect = { type: t === '2>' ? '>' : '>>', target: tokens[++i].v };
    } else if (t === '2>&1') {
      stderrRedirect = 'merge';
    } else if (wordOpts && wordOpts.has(t)) {
      pushArg(tokens[i]);
    } else if (t.startsWith('--') && !quoted) {
      flags.push(t);
    } else if (t.startsWith('-') && t.length > 1 && !quoted) {
      if (/^-\d+$/.test(t) || /[0-9:=]/.test(t) || /^[+-]\d/.test(t)) {
        flags.push(t);
      } else {
        for (let j = 1; j < t.length; j++) {
          flags.push('-' + t[j]);
        }
      }
    } else {
      pushArg(tokens[i]);
    }
  }

  return { raw: trimmed, name, args, flags, argQuoted, redirect, inputRedirect, stderrRedirect };
}

export function parsePipeline(input: string): ParsedCommand[] {
  const segments = splitOnPipe(input);
  return segments
    .map((seg) => parseSingleCommand(seg))
    .filter((cmd): cmd is ParsedCommand => cmd !== null);
}

export function parseCommand(input: string): ParsedCommand | null {
  const segments = splitOnPipe(input);
  if (segments.length === 0) return null;
  return parseSingleCommand(segments[0]);
}

export { tokenize as tokenizeForTest };
export type { Token as ParserToken };
