import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';
import { canRead } from '../access';

const VALUE_TESTS: Record<string, RegExp> = {
  '-f': /^[\d,\-]+$/,
  '-c': /^[\d,\-]+$/,
  '-b': /^[\d,\-]+$/,
  '-d': /^.$/s,
};
const LONG_TO_SHORT: Record<string, string> = {
  '--fields': '-f',
  '--characters': '-c',
  '--bytes': '-b',
  '--delimiter': '-d',
};

/**
 * El parser separa flags y args (pierde el intercalado: `cut -d ' ' -f 2`
 * llega como flags=[-d,-f], args=[' ', '2']). Se recorren los flags en orden
 * y cada flag con valor toma el primer arg restante que valida su test.
 */
function parseCutFlags(flags: string[], args: string[]): { values: Record<string, string | undefined>; rest: string[] } {
  const values: Record<string, string | undefined> = {};
  let rest = [...args];

  const takeValue = (prefix: string, nextFlagToken?: string): void => {
    const idx = rest.findIndex((a) => VALUE_TESTS[prefix].test(a));
    if (idx >= 0) {
      values[prefix] = rest[idx];
      rest = [...rest.slice(0, idx), ...rest.slice(idx + 1)];
    } else if (nextFlagToken !== undefined && VALUE_TESTS[prefix].test(nextFlagToken)) {
      // Fallback: valor embebido en el array de flags (llamadas directas al handler).
      values[prefix] = nextFlagToken;
    }
  };

  for (let fi = 0; fi < flags.length; fi++) {
    const rawFlag = flags[fi];
    let flag = rawFlag;
    // Forms largas: --fields=2 / --delimiter=:
    const longEq = Object.keys(LONG_TO_SHORT).find((l) => flag.startsWith(l + '='));
    if (longEq) {
      values[LONG_TO_SHORT[longEq]] = flag.slice(longEq.length + 1);
      continue;
    }
    if (flag in LONG_TO_SHORT) flag = LONG_TO_SHORT[flag];

    for (const prefix of Object.keys(VALUE_TESTS)) {
      if (flag === prefix) {
        takeValue(prefix, flags[fi + 1]);
      } else if (flag.startsWith(prefix) && flag.length > prefix.length) {
        values[prefix] = flag.slice(prefix.length);
      }
    }
  }
  return { values, rest };
}

function parseRanges(spec: string): number[] {
  const out: number[] = [];
  for (const part of spec.split(',')) {
    const p = part.trim();
    if (!p) continue;
    if (p.includes('-')) {
      const [a, b] = p.split('-');
      if (a === '') {
        const end = parseInt(b, 10);
        for (let i = 1; i <= end; i++) out.push(i);
      } else if (b === '' || b === undefined) {
        const start = parseInt(a, 10);
        for (let i = start; i <= 10000; i++) out.push(i);
      } else {
        const start = parseInt(a, 10);
        const end = parseInt(b, 10);
        for (let i = start; i <= end; i++) out.push(i);
      }
    } else {
      const n = parseInt(p, 10);
      if (Number.isFinite(n)) out.push(n);
    }
  }
  return [...new Set(out)].sort((x, y) => x - y);
}

export const cut: CommandHandler = {
  name: 'cut',
  execute: (args, flags, stdin) => {
    const store = useTerminalStore.getState();
    let rest = [...args];

    const parsed = parseCutFlags(flags, rest);
    rest = parsed.rest;
    const f = { value: parsed.values['-f'] };
    const c = { value: parsed.values['-c'] };
    const b = { value: parsed.values['-b'] };
    const d = { value: parsed.values['-d'] };
    let delim = '\t';
    if (d.value !== undefined) delim = d.value;

    const charMode = c.value !== undefined || b.value !== undefined;
    if (!charMode && f.value === undefined) {
      return { stdout: '', stderr: 'cut: you must specify a list of columns', exitCode: 1 };
    }
    const spec = c.value ?? b.value ?? f.value ?? '';
    const indices = spec ? parseRanges(spec) : [];

    const transform = (line: string): string => {
      if (charMode) {
        if (indices.length === 0) return line;
        // rangos abiertos tipo 3- : parseRanges genera hasta 10000, recortar a longitud
        return indices.filter((i) => i <= line.length).map((i) => line[i - 1]).join('');
      }
      if (indices.length > 0) {
        const parts = line.split(delim);
        return indices.map((i) => parts[i - 1] ?? '').join(delim);
      }
      return line;
    };

    let text: string;
    if (rest.length === 0) {
      if (stdin === undefined) return { stdout: '', stderr: 'cut: falta un archivo', exitCode: 1 };
      text = stdin;
    } else {
      const resolved = resolvePath(store.cwd, rest[0]);
      const node = store.getNode(resolved);
      if (!node) return { stdout: '', stderr: `cut: ${rest[0]}: No existe el archivo`, exitCode: 1 };
      if (node.type === 'd') return { stdout: '', stderr: `cut: ${rest[0]}: Es un directorio`, exitCode: 1 };
      if (!canRead(node.permissions)) return { stdout: '', stderr: `cut: ${rest[0]}: Permission denied`, exitCode: 1 };
      text = node.content ?? '';
    }

    const lines = text.split('\n');
    const hadTrailing = lines.length > 0 && lines[lines.length - 1] === '';
    if (hadTrailing) lines.pop();
    const out = lines.map(transform).join('\n') + (lines.length ? '\n' : '');
    return { stdout: out, stderr: '', exitCode: 0 };
  },
};
