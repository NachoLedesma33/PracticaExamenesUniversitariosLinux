import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';
import { readTextInputs, splitLines, joinLines } from './text-input';

/** Valor de una opción tipo `-s SEP` / `-sSEP` (el parser parte las pegadas). */
function optionValue(
  letter: string,
  flags: string[],
  args: string[],
  opts: { attachedPattern?: RegExp; longPrefix?: string; consumeFirstArg?: boolean },
): { value: string | undefined; rest: string[] } {
  const eq = opts.longPrefix ? flags.find((f) => f.startsWith(opts.longPrefix!)) : undefined;
  if (eq && opts.longPrefix) return { value: eq.slice(opts.longPrefix.length), rest: [...args] };
  const attached = opts.attachedPattern ? flags.find((f) => opts.attachedPattern!.test(f)) : undefined;
  if (attached && opts.attachedPattern) {
    const m = attached.match(opts.attachedPattern);
    if (m) return { value: m[1], rest: [...args] };
  }
  if (flags.includes('-' + letter)) {
    const idx = flags.indexOf('-' + letter);
    const parts: string[] = [];
    for (let i = idx + 1; i < flags.length; i++) {
      const f = flags[i]!;
      const m = f.match(/^-([\s\S])$/);
      if (!m) break;
      parts.push(m[1]!);
    }
    if (parts.length > 0) return { value: parts.join(''), rest: [...args] };
    if (opts.consumeFirstArg && args.length > 0) {
      return { value: args[0], rest: args.slice(1) };
    }
  }
  return { value: undefined, rest: [...args] };
}

export const tacCmd: CommandHandler = {
  name: 'tac',
  execute: (args, flags = [], stdin) => {
    const sepOpt = optionValue('s', flags, args, {
      longPrefix: '--separator=',
      consumeFirstArg: true,
    });
    const sep = sepOpt.value ?? '\n';
    const { inputs, stderr, failed } = readTextInputs('tac', sepOpt.rest, stdin);
    const out: string[] = [];
    for (const input of inputs) {
      const records = input.content === '' ? [] : input.content.split(sep);
      if (records.length > 0 && records[records.length - 1] === '') records.pop();
      records.reverse();
      if (records.length > 0) out.push(records.join(sep) + sep);
    }
    return { stdout: out.join(''), stderr, exitCode: failed ? 1 : 0 };
  },
};

export const revCmd: CommandHandler = {
  name: 'rev',
  execute: (args, _flags = [], stdin) => {
    void _flags;
    const { inputs, stderr, failed } = readTextInputs('rev', args, stdin);
    const out: string[] = [];
    for (const input of inputs) {
      out.push(joinLines(splitLines(input.content).map((l) => [...l].reverse().join(''))));
    }
    return { stdout: out.join(''), stderr, exitCode: failed ? 1 : 0 };
  },
};

type NlBody = 'a' | 't' | 'n';
type NlFormat = 'ln' | 'rn' | 'rz';

export const nlCmd: CommandHandler = {
  name: 'nl',
  execute: (args, flags = [], stdin) => {
    const rest = [...args];

    // El parser separa flags y args sin conservar el orden entre ellos:
    // los valores de opciones se buscan como tokens en `args`.
    const takeToken = (pred: (t: string) => boolean): string | undefined => {
      const idx = rest.findIndex(pred);
      if (idx < 0) return undefined;
      const [v] = rest.splice(idx, 1);
      return v;
    };
    const fromAttachedFlags = (letter: string, valid: string[]): string | undefined => {
      const idx = flags.indexOf('-' + letter);
      if (idx < 0) return undefined;
      const parts: string[] = [];
      for (let i = idx + 1; i < flags.length; i++) {
        const m = flags[i]!.match(/^-([\s\S])$/);
        if (!m || !valid.includes(m[1]!)) break;
        parts.push(m[1]!);
      }
      return parts.length > 0 ? parts.join('') : undefined;
    };

    let body: NlBody = 't';
    const bLong = flags.find((f) => f.startsWith('--body-numbering='));
    if (bLong) {
      const v = bLong.slice('--body-numbering='.length);
      if (v === 'a' || v === 't' || v === 'n') body = v;
    } else if (flags.includes('-b')) {
      const v = takeToken((t) => t === 'a' || t === 't' || t === 'n') ?? fromAttachedFlags('b', ['a', 't', 'n']);
      if (v === 'a' || v === 't' || v === 'n') body = v;
    }

    let format: NlFormat = 'rn';
    const nLong = flags.find((f) => f.startsWith('--number-format='));
    if (nLong) {
      const v = nLong.slice('--number-format='.length);
      if (v === 'ln' || v === 'rn' || v === 'rz') format = v;
    } else if (flags.includes('-n')) {
      const v = takeToken((t) => t === 'ln' || t === 'rn' || t === 'rz') ?? fromAttachedFlags('n', ['l', 'n', 'r', 'z']);
      if (v === 'ln' || v === 'rn' || v === 'rz') format = v;
    }

    let width = 6;
    const wLong = flags.find((f) => f.startsWith('--number-width='));
    const wAttached = flags.find((f) => /^-w\d+$/.test(f));
    if (wLong) width = parseInt(wLong.slice('--number-width='.length), 10) || width;
    else if (wAttached) width = parseInt(wAttached.slice(2), 10);
    else if (flags.includes('-w')) {
      const v = takeToken((t) => /^\d+$/.test(t));
      if (v !== undefined) width = parseInt(v, 10);
    }

    let startLine = 1;
    const vLong = flags.find((f) => f.startsWith('--starting-line-number='));
    const vAttached = flags.find((f) => /^-v\d+$/.test(f));
    if (vLong) startLine = parseInt(vLong.slice('--starting-line-number='.length), 10) || startLine;
    else if (vAttached) startLine = parseInt(vAttached.slice(2), 10);
    else if (flags.includes('-v')) {
      const v = takeToken((t) => /^\d+$/.test(t));
      if (v !== undefined) startLine = parseInt(v, 10);
    }

    let separator = '\t';
    const sLong = flags.find((f) => f.startsWith('--number-separator='));
    if (sLong) {
      separator = sLong.slice('--number-separator='.length);
    } else if (flags.includes('-s')) {
      const attached = fromAttachedFlags('s', ['.', ',', ';', ':', '|', '-', '_', '/', ' ']);
      if (attached !== undefined && rest.length > 0) {
        separator = attached;
      } else {
        // Separador separado: el primer token que no es un archivo existente.
        const store = useTerminalStore.getState();
        const idx = rest.findIndex((t) => !store.getNodeResolved(resolvePath(store.cwd, t)));
        const v = idx >= 0 ? rest.splice(idx, 1)[0] : takeToken(() => true);
        if (v !== undefined) separator = v;
      }
    }

    const { inputs, stderr, failed } = readTextInputs('nl', rest, stdin);
    const out: string[] = [];
    let counter = startLine;
    const fmtNum = (n: number): string => {
      const s = String(n);
      if (format === 'rz') return s.padStart(width, '0');
      if (format === 'ln') return s.padEnd(width);
      return s.padStart(width);
    };
    for (const input of inputs) {
      for (const line of splitLines(input.content)) {
        const numbered = body === 'a' || (body === 't' && line.trim() !== '');
        if (numbered) {
          out.push(`${fmtNum(counter)}${separator}${line}`);
          counter++;
        } else {
          out.push(`${' '.repeat(width)}${separator}${line}`);
        }
      }
    }
    return { stdout: joinLines(out), stderr, exitCode: failed ? 1 : 0 };
  },
};
