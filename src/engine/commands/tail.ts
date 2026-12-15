import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';
import { canRead } from '../access';
import { pathErrorKind, PATH_ERROR_MESSAGES } from '../path-error';

export const tail: CommandHandler = {
  name: 'tail',
  execute: (args, flags, stdin) => {
    const store = useTerminalStore.getState();
    const fileArgs = [...args];
    const nAttached = flags.find(f => /^-n\d+$/.test(f));
    const nPlusAttached = flags.find(f => /^-n\+\d+$/.test(f));
    const nSeparated = flags.includes('-n') || flags.includes('--lines');
    const dashNum = flags.find(f => /^-\d+$/.test(f));
    let count: number | undefined;
    let fromLine: number | undefined;

    if (nPlusAttached) {
      fromLine = parseInt(nPlusAttached.slice(3), 10);
    } else if (nAttached) {
      count = parseInt(nAttached.slice(2), 10);
    } else if (nSeparated && /^\+\d+$/.test(fileArgs[0] || '')) {
      fromLine = parseInt(fileArgs.shift()!.slice(1), 10);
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
    const pick = (all: string[]): string[] =>
      fromLine !== undefined ? all.slice(fromLine - 1) : all.slice(Math.max(0, all.length - lines));

    if (fileArgs.length === 0 && stdin !== undefined) {
      const tailLines = pick(linesOf(stdin)).join('\n');
      return { stdout: tailLines + (tailLines ? '\n' : ''), stderr: '', exitCode: 0 };
    }

    if (fileArgs.length === 0) {
      return { stdout: '', stderr: '', exitCode: 0 };
    }

    const resolved = resolvePath(store.cwd, fileArgs[0]);
    const node = store.getNodeResolved(resolved);
    if (!node) {
      const kind = pathErrorKind(store, resolved, fileArgs[0]) ?? 'ENOENT';
      return { stdout: '', stderr: `tail: no se puede abrir '${fileArgs[0]}': ${PATH_ERROR_MESSAGES[kind]}`, exitCode: 1 };
    }
    if (node.type === 'd') return { stdout: '', stderr: `tail: error leyendo '${fileArgs[0]}': Es un directorio`, exitCode: 1 };
    if (!canRead(node.permissions)) return { stdout: '', stderr: `tail: no se puede abrir '${fileArgs[0]}': Permission denied`, exitCode: 1 };
    const content = node.content ?? '';

    const allLines = linesOf(content);
    const tailLines = pick(allLines).join('\n');
    return { stdout: tailLines + (tailLines ? '\n' : ''), stderr: '', exitCode: 0 };
  },
};
