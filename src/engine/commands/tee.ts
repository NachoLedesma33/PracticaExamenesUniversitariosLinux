import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath, canWrite } from '../../utils';

export const tee: CommandHandler = {
  name: 'tee',
  execute: (args, flags, stdin) => {
    const append = flags.includes('-a');

    if (args.length === 0) {
      return { stdout: stdin || '', stderr: '', exitCode: 0 };
    }

    const store = useTerminalStore.getState();
    for (const arg of args) {
      const resolved = resolvePath(store.cwd, arg);
      const target = store.getNode(resolved);
      if (target && !canWrite(target.permissions, store.user)) {
        return { stdout: '', stderr: `tee: ${arg}: Permission denied`, exitCode: 1 };
      }
      const content = append ? (target?.content || '') + (stdin || '') : (stdin || '');
      if (!store.createFile(resolved, content)) {
        return { stdout: '', stderr: `tee: ${arg}: No such file or directory`, exitCode: 1 };
      }
    }

    return { stdout: stdin || '', stderr: '', exitCode: 0 };
  },
};
