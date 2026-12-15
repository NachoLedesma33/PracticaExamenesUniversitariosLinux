import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';
import { canRead } from '../access';
import { pathErrorKind, PATH_ERROR_MESSAGES } from '../path-error';

export const head: CommandHandler = {
  name: 'head',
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
    const select = (text: string): string => {
      const all = text.split('\n');
      if (all.length > 0 && all[all.length - 1] === '') all.pop();
      if (fromLine !== undefined) return all.slice(fromLine - 1).join('\n');
      return all.slice(0, lines).join('\n');
    };

    if (fileArgs.length === 0 && stdin !== undefined) {
      const headLines = select(stdin);
      return { stdout: headLines + (headLines ? '\n' : ''), stderr: '', exitCode: 0 };
    }

    if (fileArgs.length === 0) {
      return { stdout: '', stderr: '', exitCode: 0 };
    }

    const resolved = resolvePath(store.cwd, fileArgs[0]);
    const node = store.getNodeResolved(resolved);
    if (!node) {
      const kind = pathErrorKind(store, resolved, fileArgs[0]) ?? 'ENOENT';
      return { stdout: '', stderr: `head: no se puede abrir '${fileArgs[0]}': ${PATH_ERROR_MESSAGES[kind]}`, exitCode: 1 };
    }
    if (node.type === 'd') return { stdout: '', stderr: `head: error leyendo '${fileArgs[0]}': Es un directorio`, exitCode: 1 };
    if (!canRead(node.permissions)) return { stdout: '', stderr: `head: no se puede abrir '${fileArgs[0]}': Permission denied`, exitCode: 1 };
    const content = node.content ?? '';

    const headLines = select(content);
    return { stdout: headLines + (headLines ? '\n' : ''), stderr: '', exitCode: 0 };
  },
};
