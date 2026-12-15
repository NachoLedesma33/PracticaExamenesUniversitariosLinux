/**
 * Utilidades ANSI/SGR para las salidas coloreadas estilo terminal real.
 *
 * - `resolveColor(flags, ctx, defaultAuto)`: semántica GNU de `--color`:
 *   `always` siempre, `never` nunca, `auto` (o sin flag si el comando
 *   coloriza por default) solo cuando `ctx.color` es true — el executor lo
 *   pone únicamente para la ejecución interactiva que va a la terminal
 *   (último segmento del pipeline, sin redirect). Así los scripts, la
 *   validación de ejercicios y los tests programáticos reciben texto plano.
 * - `parseAnsi`: parser SGR puro para renderizar en TerminalOutput.
 * - `stripAnsi`: saca las secuencias (tests, comparaciones).
 */

const ESC = '\x1b';

export function ansiWrap(text: string, codes: string): string {
  return `${ESC}[${codes}m${text}${ESC}[0m`;
}

/** Quita todas las secuencias de escape CSI/OSC del texto. */
export function stripAnsi(text: string): string {
  if (!text.includes(ESC)) return text;
  return parseAnsi(text).map((s) => s.text).join('');
}

export interface ColorContext {
  /** true si la salida va directo a la terminal interactiva. */
  color: boolean;
}

/**
 * Decide si un comando debe emitir colores según sus flags `--color[=...]`.
 * `defaultAuto`: si el comando coloriza por default al ir a terminal
 * (ls/grep sí; diff solo con flag explícita).
 */
export function resolveColor(
  flags: string[],
  ctx: ColorContext | undefined,
  defaultAuto: boolean,
): boolean {
  let mode: string | null = null;
  for (const f of flags) {
    if (f === '--color') mode = 'always';
    else if (f.startsWith('--color=')) mode = f.slice('--color='.length);
  }
  if (mode === 'never') return false;
  if (mode === 'always') return true;
  if (mode === 'auto') return ctx?.color === true;
  if (mode !== null) return false; // valor inválido de --color
  return defaultAuto && ctx?.color === true;
}

export interface AnsiSegment {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  /** Color CSS (var del tema o hex/rgb para 256/truecolor). */
  fg?: string;
  bg?: string;
}

const FG_VARS = [
  'var(--color-terminal-dim)', // 30 negro -> dim (legible en ambos temas)
  'var(--color-terminal-red)', // 31
  'var(--color-terminal-green)', // 32
  'var(--color-terminal-yellow)', // 33
  'var(--color-terminal-cyan)', // 34 (azul del tema)
  'var(--color-terminal-magenta)', // 35
  'var(--color-terminal-cyan)', // 36
  'var(--color-terminal-fg)', // 37
];

function color256(n: number): string {
  if (n < 8) return FG_VARS[n] ?? 'var(--color-terminal-fg)';
  if (n < 16) return FG_VARS[n - 8] ?? 'var(--color-terminal-fg)';
  if (n >= 232) {
    const v = 8 + (n - 232) * 10;
    return `rgb(${v},${v},${v})`;
  }
  const idx = n - 16;
  const channel = (v: number) => (v === 0 ? 0 : 55 + v * 40);
  const r = channel(Math.floor(idx / 36));
  const g = channel(Math.floor((idx % 36) / 6));
  const b = channel(idx % 6);
  return `rgb(${r},${g},${b})`;
}

interface SgrState {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  fg?: string;
  bg?: string;
}

/** Parsea secuencias SGR (`ESC[...m`) en segmentos con estilo. El resto de
 *  secuencias de escape se descartan. Texto sin escapes -> un segmento. */
export function parseAnsi(text: string): AnsiSegment[] {
  const segments: AnsiSegment[] = [];
  const push = (chunk: string, state: SgrState): void => {
    if (!chunk) return;
    const seg: AnsiSegment = { text: chunk };
    if (state.bold) seg.bold = true;
    if (state.italic) seg.italic = true;
    if (state.underline) seg.underline = true;
    if (state.fg) seg.fg = state.fg;
    if (state.bg) seg.bg = state.bg;
    const last = segments[segments.length - 1];
    if (
      last &&
      !!last.bold === !!seg.bold &&
      !!last.italic === !!seg.italic &&
      !!last.underline === !!seg.underline &&
      last.fg === seg.fg &&
      last.bg === seg.bg
    ) {
      last.text += chunk;
    } else {
      segments.push(seg);
    }
  };

  let state: SgrState = { bold: false, italic: false, underline: false };
  let i = 0;
  let plainStart = 0;

  const applySgr = (params: string): void => {
    const codes = params === '' ? [0] : params.split(';').map((p) => (p === '' ? 0 : Number(p)));
    for (let k = 0; k < codes.length; k++) {
      const code = codes[k]!;
      if (code === 0) state = { bold: false, italic: false, underline: false };
      else if (code === 1) state.bold = true;
      else if (code === 3) state.italic = true;
      else if (code === 4) state.underline = true;
      else if (code === 22) state.bold = false;
      else if (code === 23) state.italic = false;
      else if (code === 24) state.underline = false;
      else if (code >= 30 && code <= 37) state.fg = FG_VARS[code - 30];
      else if (code === 39) state.fg = undefined;
      else if (code >= 40 && code <= 47) state.bg = FG_VARS[code - 40];
      else if (code === 49) state.bg = undefined;
      else if (code >= 90 && code <= 97) state.fg = FG_VARS[code - 90];
      else if (code >= 100 && code <= 107) state.bg = FG_VARS[code - 100];
      else if (code === 38 || code === 48) {
        const target = code === 38 ? 'fg' : 'bg';
        const next = codes[k + 1];
        if (next === 5 && codes[k + 2] !== undefined) {
          state[target] = color256(codes[k + 2]!);
          k += 2;
        } else if (next === 2 && codes[k + 4] !== undefined) {
          state[target] = `rgb(${codes[k + 2]},${codes[k + 3]},${codes[k + 4]})`;
          k += 4;
        }
      }
    }
  };

  while (i < text.length) {
    if (text[i] !== ESC) {
      i++;
      continue;
    }
    // Encontró un escape: volcar el texto plano previo con el estado actual.
    push(text.slice(plainStart, i), state);
    const next = text[i + 1];
    if (next === '[') {
      // CSI: parámetros hasta la byte final (@-~).
      let j = i + 2;
      while (j < text.length && !/[A-Za-z@~]/.test(text[j] ?? '')) j++;
      const final = text[j] ?? '';
      const params = text.slice(i + 2, j);
      if (final === 'm') applySgr(params);
      i = j + 1;
    } else if (next === ']') {
      // OSC: hasta BEL o ST.
      let j = i + 2;
      while (j < text.length && text[j] !== '\x07' && !(text[j] === ESC && text[j + 1] === '\\')) j++;
      i = text[j] === ESC ? j + 2 : j + 1;
    } else {
      i += 2; // escape simple de dos caracteres: se descarta
    }
    plainStart = i;
  }
  push(text.slice(plainStart), state);
  return segments;
}
