/**
 * Resaltado de sintaxis bash para el modo editor de código (TextEditor).
 * Tokenizer puro por línea: la UI lo usa para pintar segmentos con color
 * según el tema. Sin estado entre líneas (los strings multilínea y los
 * heredocs no se tratan como bloque, igual que un resaltado simple).
 */
export type HighlightKind =
  | 'shebang'
  | 'comment'
  | 'string'
  | 'variable'
  | 'keyword'
  | 'number'
  | 'plain';

export interface HighlightSegment {
  text: string;
  kind: HighlightKind;
}

const KEYWORDS = new Set([
  'if', 'then', 'else', 'elif', 'fi',
  'for', 'while', 'until', 'do', 'done',
  'case', 'esac', 'function', 'in', 'select', 'time',
]);

// Tras estos keywords el siguiente término vuelve a ser posición de comando.
const KEYWORDS_AFTER_WHICH_COMMAND_FOLLOWS = new Set([
  'if', 'then', 'else', 'elif', 'for', 'while', 'until', 'do', 'case', 'function', 'select', 'time',
]);

/**
 * ¿El archivo abre en modo código? Sí si su contenido empieza con shebang
 * (`#!/bin/bash`, `#!/bin/sh`…) o si la ruta termina en `.sh`.
 */
export function bashCodeModeFor(content: string, path: string): boolean {
  if (content.startsWith('#!')) return true;
  return /\.sh$/i.test(path);
}

function isWordChar(c: string | undefined): boolean {
  return c !== undefined && /[A-Za-z0-9_]/.test(c);
}

/** Lee una variable `$…` desde `line[i] === '$'`. Devuelve [texto, próximo índice]. */
function scanVariable(line: string, i: number): [string, number] {
  const next = line[i + 1];
  if (next === undefined) return ['$', i + 1];
  if (next === '{') {
    const close = line.indexOf('}', i + 2);
    const stop = close === -1 ? line.length : close + 1;
    return [line.slice(i, stop), stop];
  }
  if (/[0-9]/.test(next)) return [line.slice(i, i + 2), i + 2];
  if (/[A-Za-z_]/.test(next)) {
    let j = i + 1;
    while (isWordChar(line[j])) j++;
    return [line.slice(i, j), j];
  }
  if ('@*#?$!-'.includes(next)) return [line.slice(i, i + 2), i + 2];
  return ['$', i + 1];
}

export function tokenizeBashLine(line: string, isFirstLine: boolean): HighlightSegment[] {
  if (isFirstLine && line.startsWith('#!')) {
    return [{ text: line, kind: 'shebang' }];
  }

  const segs: HighlightSegment[] = [];
  const push = (text: string, kind: HighlightKind): void => {
    if (!text) return;
    const last = segs[segs.length - 1];
    if (last && last.kind === kind) last.text += text;
    else segs.push({ text, kind });
  };

  // Escanea un string con comillas dobles desde la comilla de apertura,
  // permitiendo variables interpoladas como segmentos propios.
  const scanDoubleQuoted = (start: number): number => {
    push('"', 'string');
    let j = start + 1;
    while (j < line.length) {
      const c = line[j];
      if (c === '\\') {
        push(line.slice(j, j + 2), 'string');
        j += 2;
      } else if (c === '"') {
        push('"', 'string');
        return j + 1;
      } else if (c === '$') {
        const [txt, next] = scanVariable(line, j);
        push(txt, txt.length > 1 ? 'variable' : 'string');
        j = next;
      } else {
        push(c ?? '', 'string');
        j++;
      }
    }
    return j;
  };

  let expectCommand = true;
  // En `for f in ...` la variable f no apaga la posición de comando:
  // el `in` que sigue es keyword.
  let forAwaitingVar = false;
  let i = 0;
  while (i < line.length) {
    const ch = line[i] ?? '';

    // Comentario: `#` al inicio o tras espacio/;/|/&/( (en bash `#` pega
    // solo como comienzo de palabra).
    if (ch === '#' && (i === 0 || /[\s;&|()]/.test(line[i - 1] ?? ''))) {
      push(line.slice(i), 'comment');
      break;
    }

    if (ch === '"') {
      i = scanDoubleQuoted(i);
      expectCommand = false;
      continue;
    }

    if (ch === "'") {
      const close = line.indexOf("'", i + 1);
      const stop = close === -1 ? line.length : close + 1;
      push(line.slice(i, stop), 'string');
      i = stop;
      expectCommand = false;
      continue;
    }

    if (ch === '$') {
      const [txt, next] = scanVariable(line, i);
      push(txt, txt.length > 1 ? 'variable' : 'plain');
      i = next;
      expectCommand = false;
      continue;
    }

    if (ch === '\\') {
      push(line.slice(i, i + 2), 'plain');
      i += 2;
      continue;
    }

    if (';|&('.includes(ch)) {
      push(ch, 'plain');
      i++;
      expectCommand = true;
      continue;
    }
    if (ch === ')') {
      push(ch, 'plain');
      i++;
      expectCommand = false;
      continue;
    }

    if (isWordChar(ch)) {
      let j = i;
      while (isWordChar(line[j])) j++;
      const word = line.slice(i, j);
      if (/^\d+(\.\d+)?$/.test(word)) {
        push(word, 'number');
      } else if (expectCommand && KEYWORDS.has(word)) {
        push(word, 'keyword');
        if (word === 'for') forAwaitingVar = true;
        if (!KEYWORDS_AFTER_WHICH_COMMAND_FOLLOWS.has(word)) expectCommand = false;
      } else if (forAwaitingVar) {
        push(word, 'plain');
        forAwaitingVar = false;
        expectCommand = true;
      } else {
        push(word, 'plain');
        expectCommand = false;
      }
      i = j;
      continue;
    }

    push(ch, 'plain');
    i++;
  }

  return segs;
}
