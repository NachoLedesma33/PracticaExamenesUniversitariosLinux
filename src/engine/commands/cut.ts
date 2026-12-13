import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';

function flagWithValue(flags: string[], args: string[], prefix: string, valueTest: RegExp): { value: string | undefined; args: string[] } {
  const idx = flags.findIndex((f) => f === prefix || f.startsWith(prefix));
  if (idx < 0) return { value: undefined, args };
  const flag = flags[idx];
  if (flag.startsWith(prefix) && flag.length > prefix.length) {
    return { value: flag.slice(prefix.length), args };
  }
  if (args.length > 0 && valueTest.test(args[0])) {
    return { value: args[0], args: args.slice(1) };
  }
  if (idx + 1 < flags.length) return { value: flags[idx + 1], args };
  return { value: undefined, args };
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

    const f = flagWithValue(flags, rest, '-f', /^[\d,\-]+$/);
    rest = f.args;
    const c = flagWithValue(flags, rest, '-c', /^[\d,\-]+$/);
    rest = c.args;
    const b = flagWithValue(flags, rest, '-b', /^[\d,\-]+$/);
    rest = b.args;
    const d = flagWithValue(flags, rest, '-d', /^.$/s);
    rest = d.args;
    // -d puede venir como arg suelto tras flag -d separado: si quedó un arg de 1 char y -d sin valor
    let delim = '\t';
    if (d.value !== undefined && d.value.length === 1) delim = d.value;
    else if (d.value !== undefined) delim = d.value;

    const charMode = c.value !== undefined || b.value !== undefined;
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
      const content = store.readFile(resolved);
      if (content === null) return { stdout: '', stderr: `cut: ${rest[0]}: No existe el archivo`, exitCode: 1 };
      text = content;
    }

    const lines = text.split('\n');
    const hadTrailing = lines.length > 0 && lines[lines.length - 1] === '';
    if (hadTrailing) lines.pop();
    const out = lines.map(transform).join('\n') + (lines.length ? '\n' : '');
    return { stdout: out, stderr: '', exitCode: 0 };
  },
};
