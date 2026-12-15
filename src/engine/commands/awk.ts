import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';
import { canRead } from '../access';
import { pathErrorKind, PATH_ERROR_MESSAGES } from '../path-error';

type Part =
  | { kind: 'literal'; value: string }
  | { kind: 'field'; name: number | 'NF'; literals: string[] };

function readQuoted(source: string, start: number): { value: string; next: number } | null {
  const quote = source[start];
  let value = '';
  for (let i = start + 1; i < source.length; i++) {
    const char = source[i];
    if (char === '\\' && i + 1 < source.length) {
      value += source[++i];
    } else if (char === quote) {
      return { value, next: i + 1 };
    } else {
      value += char;
    }
  }
  return null;
}

function parseProgram(program: string): Part[][] | null {
  const match = program.match(/^\{\s*print\s+([\s\S]+?)\s*\}$/);
  if (!match) return null;

  const body = match[1];
  const expressions: Part[][] = [];
  let current: Part[] = [];
  let i = 0;

  const flush = () => {
    if (current.length > 0) expressions.push(current);
    current = [];
  };

  while (i < body.length) {
    const char = body[i];

    if (/\s/.test(char)) {
      i++;
      continue;
    }
    if (char === ',') {
      flush();
      i++;
      continue;
    }
    if (char === '"' || char === "'") {
      const quoted = readQuoted(body, i);
      if (!quoted) return null;
      current.push({ kind: 'literal', value: quoted.value });
      i = quoted.next;
      continue;
    }
    if (char === '$') {
      i++;
      let name: number | 'NF';
      if (body.startsWith('NF', i)) {
        name = 'NF';
        i += 2;
      } else {
        const start = i;
        while (i < body.length && /\d/.test(body[i])) i++;
        if (i === start) return null;
        name = Number(body.slice(start, i));
      }

      const literals: string[] = [];
      while (i < body.length && (body[i] === '"' || body[i] === "'")) {
        const quoted = readQuoted(body, i);
        if (!quoted) return null;
        literals.push(quoted.value);
        i = quoted.next;
      }
      current.push({ kind: 'field', name, literals });
      continue;
    }

    return null;
  }

  flush();
  return expressions.length > 0 ? expressions : null;
}

function evaluate(expressions: Part[][], input: string): string {
  const lines = input.endsWith('\n') ? input.slice(0, -1).split('\n') : input.split('\n');
  const output = lines.map(line => {
    const trimmed = line.trim();
    const fields = trimmed ? trimmed.split(/\s+/) : [];
    return expressions.map(expression => expression.map(part => {
      if (part.kind === 'literal') return part.value;
      const index = part.name === 'NF' ? fields.length : Number(part.name);
      return (fields[index - 1] ?? '') + part.literals.join('');
    }).join('')).join(' ');
  });

  return output.length > 0 ? `${output.join('\n')}\n` : '';
}

export const awk: CommandHandler = {
  name: 'awk',
  execute: (args, flags = [], stdin) => {
    if (flags.length > 0) {
      return { stdout: '', stderr: `awk: opción no soportada '${flags[0]}'`, exitCode: 1 };
    }
    if (args.length === 0 || (args.length === 1 && !stdin)) {
      return { stdout: '', stderr: 'awk: se esperaba programa y entrada estándar', exitCode: 1 };
    }

    const expressions = parseProgram(args[0]);
    if (!expressions) {
      return { stdout: '', stderr: 'awk: programa inválido', exitCode: 1 };
    }

    const files = args.slice(1);
    let input: string;
    if (files.length > 0) {
      // F7: archivos como operandos — existencia/tipo/lectura ANTES de procesar.
      const store = useTerminalStore.getState();
      const parts: string[] = [];
      for (const file of files) {
        const resolved = resolvePath(store.cwd, file);
        const node = store.getNodeResolved(resolved);
        if (!node) {
          const kind = pathErrorKind(store, resolved, file) ?? 'ENOENT';
          return { stdout: '', stderr: `awk: ${file}: ${PATH_ERROR_MESSAGES[kind]}`, exitCode: 2 };
        }
        if (node.type === 'd') {
          return { stdout: '', stderr: `awk: ${file}: Es un directorio`, exitCode: 2 };
        }
        if (node.type === '-' && !canRead(node.permissions)) {
          return { stdout: '', stderr: `awk: ${file}: Permission denied`, exitCode: 2 };
        }
        parts.push(store.readFile(resolved) ?? '');
      }
      input = parts.map((p) => (p.endsWith('\n') || p === '' ? p : p + '\n')).join('');
    } else {
      input = stdin ?? '';
    }

    return { stdout: evaluate(expressions, input), stderr: '', exitCode: 0 };
  },
};
