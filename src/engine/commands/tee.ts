import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';
import { canWrite } from '../access';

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
      if (target) {
        if (target.type === 'd') return { stdout: '', stderr: `tee: ${arg}: Es un directorio`, exitCode: 1 };
        if (!canWrite(target.permissions)) return { stdout: '', stderr: `tee: ${arg}: Permission denied`, exitCode: 1 };
      } else {
        const parent = store.getNode(resolved.split('/').slice(0,-1).join('/') || '/');
        if (!parent) return { stdout: '', stderr: `tee: ${arg}: No such file or directory`, exitCode: 1 };
        if (!canWrite(parent.permissions)) return { stdout: '', stderr: `tee: ${arg}: Permission denied`, exitCode: 1 };
      }
      const content = append ? (target?.content || '') + (stdin || '') : (stdin || '');
      if (!store.createFile(resolved, content)) {
        return { stdout: '', stderr: `tee: ${arg}: Permission denied`, exitCode: 1 };
      }
    }

    return { stdout: stdin || '', stderr: '', exitCode: 0 };
  },
};
