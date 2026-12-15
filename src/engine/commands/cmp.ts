import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';
import { canRead } from '../access';

export const cmp: CommandHandler = {
  name: 'cmp',
  execute: (args, flags = []) => {
    const listBytes = flags.includes('-l') || flags.includes('--verbose');
    if (args.length < 2) {
      return { stdout: '', stderr: 'cmp: faltan operandos', exitCode: 1 };
    }

    const store = useTerminalStore.getState();
    const file1 = resolvePath(store.cwd, args[0]);
    const file2 = resolvePath(store.cwd, args[1]);

    const n1 = store.getNode(file1);
    const n2 = store.getNode(file2);
    if (!n1) return { stdout: '', stderr: `cmp: no se puede abrir '${args[0]}'`, exitCode: 2 };
    if (!n2) return { stdout: '', stderr: `cmp: no se puede abrir '${args[1]}'`, exitCode: 2 };
    if (n1.type === 'd') return { stdout: '', stderr: `cmp: ${args[0]}: Es un directorio`, exitCode: 2 };
    if (n2.type === 'd') return { stdout: '', stderr: `cmp: ${args[1]}: Es un directorio`, exitCode: 2 };
    if (!canRead(n1.permissions)) return { stdout: '', stderr: `cmp: ${args[0]}: Permission denied`, exitCode: 2 };
    if (!canRead(n2.permissions)) return { stdout: '', stderr: `cmp: ${args[1]}: Permission denied`, exitCode: 2 };
    const content1 = n1.content ?? '';
    const content2 = n2.content ?? '';

    const minLen = Math.min(content1.length, content2.length);
    const diffs: number[] = [];
    for (let i = 0; i < minLen; i++) {
      if (content1[i] !== content2[i]) diffs.push(i);
    }
    const lengthDiffers = content1.length !== content2.length;

    if (diffs.length === 0 && !lengthDiffers) {
      return { stdout: '', stderr: '', exitCode: 0 };
    }

    if (listBytes) {
      const lines = diffs.map((i) =>
        `${i + 1} ${content1.charCodeAt(i).toString(8)} ${content2.charCodeAt(i).toString(8)}`,
      );
      if (lengthDiffers) {
        const shorter = content1.length < content2.length ? args[0] : args[1];
        lines.push(`cmp: EOF on ${shorter} after byte ${minLen}`);
      }
      return { stdout: lines.join('\n') + '\n', stderr: '', exitCode: 1 };
    }

    if (diffs.length > 0) {
      const i = diffs[0];
      const line = content1.slice(0, i).split('\n').length;
      return {
        stdout: `difieren: byte ${i + 1}, línea ${line}`,
        stderr: '',
        exitCode: 1,
      };
    }

    return {
      stdout: `difieren: byte ${minLen + 1}, línea ${content1.split('\n').length}`,
      stderr: '',
      exitCode: 1,
    };
  },
};
