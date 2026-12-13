import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';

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

    const content1 = store.readFile(file1);
    const content2 = store.readFile(file2);

    if (content1 === null) {
      return { stdout: '', stderr: `cmp: no se puede abrir '${args[0]}'`, exitCode: 1 };
    }
    if (content2 === null) {
      return { stdout: '', stderr: `cmp: no se puede abrir '${args[1]}'`, exitCode: 1 };
    }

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
