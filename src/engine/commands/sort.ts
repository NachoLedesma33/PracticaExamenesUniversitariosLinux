import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';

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
    const reverse = flags.includes('-r') || flags.includes('--reverse');
    const numeric = flags.includes('-n') || flags.includes('--numeric-sort');
    const fold = flags.includes('-f') || flags.includes('--ignore-case');
    const unique = flags.includes('-u');
    const keySpecs: ReturnType<typeof parseKeySpec>[] = [];
    let separator: string | undefined;
    let outputFile: string | undefined;

    for (let i = 0; i < flags.length; i++) {
      const flag = flags[i];
      if (/^-k.+$/.test(flag) && flag.length > 2) keySpecs.push(parseKeySpec(flag.slice(2)));
      else if (flag === '-t' && i + 1 < flags.length) separator = flags[++i];
      else if (/^-t./s.test(flag) && flag.length > 2) separator = flag.slice(2);
      else if (flag === '-o' && i + 1 < flags.length) outputFile = flags[++i];
      else if (/^-o./s.test(flag) && flag.length > 2) outputFile = flag.slice(2);
      else if (/^-k\d/.test(flag)) keySpecs.push(parseKeySpec(flag.slice(2)));
    }

    const fileArgs: string[] = [];
    let pendingKey = flags.includes('-k');
    let pendingSep = flags.includes('-t') && separator === undefined;
    let pendingOut = flags.includes('-o') && outputFile === undefined;
    for (let i = 0; i < args.length; i++) {
      if (pendingSep) { separator = args[i]; pendingSep = false; continue; }
      if (pendingOut) { outputFile = args[i]; pendingOut = false; continue; }
      if (pendingKey && /^\d+[a-z]*$/.test(args[i])) {
        keySpecs.push(parseKeySpec(args[i]));
        pendingKey = false;
      } else if (args[i] === '-k' && i + 1 < args.length) {
        keySpecs.push(parseKeySpec(args[++i]));
      } else if (args[i] === '-t' && i + 1 < args.length && separator === undefined) {
        separator = args[++i];
      } else if (args[i] === '-o' && i + 1 < args.length && outputFile === undefined) {
        outputFile = args[++i];
      } else {
        fileArgs.push(args[i]);
      }
    }
    const filePaths = fileArgs.filter((a) => !a.startsWith('-'));

    let content: string | null = null;
    if (filePaths.length > 0) {
      const resolved = resolvePath(store.cwd, filePaths[0]);
      content = store.readFile(resolved);
      if (content === null) {
        return { stdout: '', stderr: `sort: ${filePaths[0]}: No existe el archivo`, exitCode: 1 };
      }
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
        if (ks.reverse) cmp = -cmp;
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
      if (reverse && keySpecs.every((k) => !k.reverse)) last = -last;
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
