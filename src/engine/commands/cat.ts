import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';
import { canRead } from '../access';
import { pathErrorKind, PATH_ERROR_MESSAGES } from '../path-error';

function numberLines(text: string): string {
  const lines = text.split('\n');
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  const numbered = lines.map((line, i) => `${(i + 1).toString().padStart(6)}  ${line}`).join('\n');
  return text.endsWith('\n') && lines.length > 0 ? numbered + '\n' : numbered;
}

export const cat: CommandHandler = {
  name: 'cat',
  execute: (args, flags, stdin) => {
    if (args.length === 0 && stdin) {
      const showNumbers = flags.includes('-n');
      let result = stdin;
      if (showNumbers) {
        result = numberLines(stdin);
      }
      if (!result.endsWith('\n')) result += '\n';
      return { stdout: result, stderr: '', exitCode: 0 };
    }

    if (args.length === 0) {
      return { stdout: stdin || '', stderr: '', exitCode: 0 };
    }

    const store = useTerminalStore.getState();
    const showNumbers = flags.includes('-n');
    const outputs: string[] = [];
    const errors: string[] = [];

    for (const arg of args) {
      if (arg === '-' && stdin) { outputs.push(stdin); continue; }
      const resolved = resolvePath(store.cwd, arg);
      const node = store.getNodeResolved(resolved);
      if (!node) {
        const kind = pathErrorKind(store, resolved, arg) ?? 'ENOENT';
        errors.push(`cat: ${arg}: ${PATH_ERROR_MESSAGES[kind]}`);
        continue;
      }
      if (node.type === 'd') {
        errors.push(`cat: ${arg}: Es un directorio`);
        continue;
      }
      if (!canRead(node.permissions)) {
        errors.push(`cat: ${arg}: Permission denied`);
        continue;
      }
      let result = node.content ?? '';
      if (showNumbers) {
        result = numberLines(result);
      }
      outputs.push(result);
    }

    return { stdout: outputs.join(''), stderr: errors.join('\n'), exitCode: errors.length > 0 ? 1 : 0 };
  },
};
