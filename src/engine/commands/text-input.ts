import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';
import { canRead } from '../access';
import { pathErrorKind, PATH_ERROR_MESSAGES } from '../path-error';

export interface TextInput {
  label: string | null;
  content: string;
}

export interface TextInputsResult {
  inputs: TextInput[];
  stderr: string;
  failed: boolean;
}

/** Lee archivos (o stdin con `-`/sin archivos) al estilo de cat/wc. */
export function readTextInputs(cmd: string, files: string[], stdin?: string): TextInputsResult {
  if (files.length === 0) {
    return { inputs: [{ label: null, content: stdin ?? '' }], stderr: '', failed: false };
  }
  const store = useTerminalStore.getState();
  const inputs: TextInput[] = [];
  const errors: string[] = [];
  for (const arg of files) {
    if (arg === '-') {
      inputs.push({ label: '-', content: stdin ?? '' });
      continue;
    }
    const resolved = resolvePath(store.cwd, arg);
    const node = store.getNodeResolved(resolved);
    if (!node) {
      const kind = pathErrorKind(store, resolved, arg) ?? 'ENOENT';
      errors.push(`${cmd}: ${arg}: ${PATH_ERROR_MESSAGES[kind]}`);
      continue;
    }
    if (node.type === 'd') {
      errors.push(`${cmd}: ${arg}: Es un directorio`);
      continue;
    }
    if (!canRead(node.permissions)) {
      errors.push(`${cmd}: ${arg}: Permission denied`);
      continue;
    }
    inputs.push({ label: arg, content: node.content ?? '' });
  }
  return { inputs, stderr: errors.join('\n'), failed: errors.length > 0 };
}

/** Parte en líneas sin el `\n` final (un `\n` final no crea línea extra). */
export function splitLines(content: string): string[] {
  if (content === '') return [];
  const lines = content.split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  return lines;
}

export function joinLines(lines: string[]): string {
  return lines.length > 0 ? lines.join('\n') + '\n' : '';
}
