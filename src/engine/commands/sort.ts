import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';
import { canRead } from '../access';

function parseKeySpec(s: string): { field: number; numeric: boolean; reverse: boolean; fold: boolean } {
  const match = s.match(/^(\d+)?([a-z]*)/);
  return {
    field: match && match[1] ? parseInt(match[1]) - 1 : 0,
    numeric: match ? match[2].includes('n') : false,
    reverse: match ? match[2].includes('r') : false,
    fold: match ? match[2].includes('f') : false,
  };
}

export const sortCmd: CommandHandler = {
  name: 'sort',
  execute: (args, flags, stdin) => {
    const store = useTerminalStore.getState();
    // Flags combinados (-nr, -rn...): la letra puede venir agrupada
    const hasLetter = (ch: string) => flags.some((f) => /^-[a-zA-Z]/.test(f) && !f.startsWith('--') && f.slice(1).includes(ch));
    const reverse = hasLetter('r') || flags.includes('--reverse');
    const numeric = hasLetter('n') || flags.includes('--numeric-sort');
    const fold = hasLetter('f') || flags.includes('--ignore-case');
    const unique = hasLetter('u');
    const keySpecs: ReturnType<typeof parseKeySpec>[] = [];
    let separator: string | undefined;
    let outputFile: string | undefined;

    // Formas pegadas: -k3, -t:, -oARCHIVO
    for (const flag of flags) {
      if (/^-k\d/.test(flag)) keySpecs.push(parseKeySpec(flag.slice(2)));
      else if (/^-t./s.test(flag) && flag.length > 2) separator = flag.slice(2);
      else if (/^-o./s.test(flag) && flag.length > 2 && !/^-o$/.test(flag)) outputFile = flag.slice(2);
    }

    // El parser separa flags y args: los valores de -t/-k/-o quedan en args,
    // en el mismo orden en que aparecen sus flags. Se consumen en ese orden.
    const slots: Array<'sep' | 'key' | 'out'> = [];
    for (const flag of flags) {
      if (flag === '-t') slots.push('sep');
      else if (flag === '-k') slots.push('key');
      else if (flag === '-o') slots.push('out');
    }
    const remaining = [...args];
    for (const slot of slots) {
      if (remaining.length === 0) break;
      if (slot === 'key') {
        // El valor de -k siempre empieza con dígito (2, 2n, 3.1...): se lo
        // busca entre los args restantes para no comerse un archivo que
        // el parser haya dejado primero (p. ej. `sort datos -k 2n`).
        const j = remaining.findIndex((a) => /^\d/.test(a));
        const val = j >= 0 ? remaining.splice(j, 1)[0] : remaining.shift()!;
        keySpecs.push(parseKeySpec(val));
      } else if (slot === 'sep') {
        separator = remaining.shift();
      } else {
        outputFile = remaining.shift();
      }
    }
    const fileArgs = remaining;
    const filePaths = fileArgs.filter((a) => !a.startsWith('-'));

    let content: string | null = null;
    if (filePaths.length > 0) {
      const resolved = resolvePath(store.cwd, filePaths[0]);
      const node = store.getNode(resolved);
      if (!node) {
        return { stdout: '', stderr: `sort: ${filePaths[0]}: No existe el archivo`, exitCode: 1 };
      }
      if (node.type === 'd') return { stdout: '', stderr: `sort: read failed: ${filePaths[0]}: Es un directorio`, exitCode: 2 };
      if (!canRead(node.permissions)) return { stdout: '', stderr: `sort: ${filePaths[0]}: Permission denied`, exitCode: 2 };
      content = node.content ?? '';
    } else if (stdin !== undefined) {
      content = stdin;
    }

    if (content === null) return { stdout: '', stderr: '', exitCode: 0 };

    const rawLines = content.split('\n');
    if (rawLines.length > 0 && rawLines[rawLines.length - 1] === '') rawLines.pop();
    let lines = rawLines;

    const splitFields = (line: string): string[] =>
      separator !== undefined && separator !== '' ? line.split(separator) : line.split(/\s+/);

    const compareByKeys = (a: string, b: string): number => {
      for (const ks of keySpecs) {
        const aVal = splitFields(a)[ks.field] ?? '';
        const bVal = splitFields(b)[ks.field] ?? '';
        let cmp: number;
        if (ks.numeric || numeric) {
          cmp = (parseFloat(aVal) || 0) - (parseFloat(bVal) || 0);
        } else if (ks.fold || fold) {
          cmp = aVal.toLowerCase().localeCompare(bVal.toLowerCase());
        } else {
          cmp = aVal.localeCompare(bVal);
        }
        if (numeric && !ks.numeric && keySpecs.length === 0) cmp = (parseFloat(a) || 0) - (parseFloat(b) || 0);
        if (ks.reverse || reverse) cmp = -cmp;
        if (cmp !== 0) return cmp;
      }
      if (keySpecs.length === 0) {
        let cmp: number;
        if (numeric) cmp = (parseFloat(a) || 0) - (parseFloat(b) || 0);
        else if (fold) cmp = a.toLowerCase().localeCompare(b.toLowerCase());
        else cmp = a.localeCompare(b);
        return reverse ? -cmp : cmp;
      }
      let last = a.localeCompare(b);
      if (reverse || keySpecs.some((k) => k.reverse)) last = -last;
      return last;
    };

    let sorted = [...lines].sort(compareByKeys);
    if (unique) sorted = sorted.filter((l, i) => i === 0 || l !== sorted[i - 1]);

    const out = sorted.join('\n') + (sorted.length ? '\n' : '');
    if (outputFile) {
      const ok = store.createFile(resolvePath(store.cwd, outputFile), out);
      if (!ok) return { stdout: '', stderr: `sort: no se puede escribir '${outputFile}'`, exitCode: 1 };
      return { stdout: '', stderr: '', exitCode: 0 };
    }
    return { stdout: out, stderr: '', exitCode: 0 };
  },
};
