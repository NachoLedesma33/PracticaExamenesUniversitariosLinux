import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';

export const touch: CommandHandler = {
  name: 'touch',
  execute: (args) => {
    if (args.length === 0) {
      return { stdout: '', stderr: 'touch: falta un operando', exitCode: 1 };
    }

    const store = useTerminalStore.getState();
    const errors = [];
    for (const arg of args) {
      const resolved = resolvePath(store.cwd, arg);
      if (store.nodeExists(resolved)) continue;
      const ok = store.createFile(resolved);
      if (!ok) errors.push(`touch: no se puede efectuar 'touch' en '${arg}': Permission denied`);
    }

    return { stdout: '', stderr: errors.join('\n'), exitCode: errors.length ? 1 : 0 };
  },
};
