import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';
import { canRead } from '../access';

export const less: CommandHandler = {
  name: 'less',
  execute: (args, _flags, stdin) => {
    if (args.length === 0 && stdin) {
      return { stdout: stdin + '\n(END)\n', stderr: '', exitCode: 0 };
    }
    if (args.length === 0) return { stdout: '', stderr: '', exitCode: 0 };

    const store = useTerminalStore.getState();
    const resolved = resolvePath(store.cwd, args[0]);
    const node = store.getNodeResolved(resolved);
    if (!node) {
      return { stdout: '', stderr: `less: ${args[0]}: No existe el archivo`, exitCode: 1 };
    }
    if (node.type === 'd') return { stdout: '', stderr: `less: ${args[0]}: Es un directorio`, exitCode: 1 };
    if (!canRead(node.permissions)) return { stdout: '', stderr: `less: ${args[0]}: Permission denied`, exitCode: 1 };
    const content = node.content ?? '';
    return { stdout: content + '\n(END)\n', stderr: '', exitCode: 0 };
  },
};
