import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';

export const tail: CommandHandler = {
  name: 'tail',
  execute: (args, flags, stdin) => {
    const store = useTerminalStore.getState();
    const fileArgs = [...args];
    const nAttached = flags.find(f => /^-n\d+$/.test(f));
    const nSeparated = flags.includes('-n') || flags.includes('--lines');
    const dashNum = flags.find(f => /^-\d+$/.test(f));
    let count: number | undefined;

    if (nAttached) {
      count = parseInt(nAttached.slice(2), 10);
    } else if (nSeparated && /^\d+$/.test(fileArgs[0] || '')) {
      count = parseInt(fileArgs.shift()!, 10);
    } else if (/^-\d+$/.test(fileArgs[0] || '')) {
      count = parseInt(fileArgs.shift()!.slice(1), 10);
    } else if (dashNum) {
      count = parseInt(dashNum.slice(1), 10);
    }
    const lines = count && count > 0 ? count : 10;
    const linesOf = (text: string) => {
      const allLines = text.split('\n');
      if (allLines[allLines.length - 1] === '') allLines.pop();
      return allLines;
    };

    if (fileArgs.length === 0 && stdin !== undefined) {
      const stdinLines = linesOf(stdin);
      const tailLines = stdinLines.slice(Math.max(0, stdinLines.length - lines)).join('\n');
      return { stdout: tailLines + (tailLines ? '\n' : ''), stderr: '', exitCode: 0 };
    }

    if (fileArgs.length === 0) {
      return { stdout: '', stderr: '', exitCode: 0 };
    }

    const resolved = resolvePath(store.cwd, fileArgs[0]);
    const content = store.readFile(resolved);
    if (content === null) {
      return { stdout: '', stderr: `tail: no se puede abrir '${fileArgs[0]}'`, exitCode: 1 };
    }

    const allLines = linesOf(content);
    const tailLines = allLines.slice(Math.max(0, allLines.length - lines)).join('\n');
    return { stdout: tailLines + (tailLines ? '\n' : ''), stderr: '', exitCode: 0 };
  },
};
