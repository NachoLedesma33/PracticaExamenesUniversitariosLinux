import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';

export const umask: CommandHandler = {
  name: 'umask',
  execute: (args) => {
    const store = useTerminalStore.getState() as any;
    if (args.length === 0) {
      return { stdout: `${store.umask ?? '0022'}\n`, stderr: '', exitCode: 0 };
    }
    const value = args[0];
    if (!/^0?[0-7]{3}$/.test(value) && !/^0[0-7]{3}$/.test(value)) {
      return { stdout: '', stderr: `umask: valor inválido '${value}'`, exitCode: 1 };
    }
    const normalized = value.padStart(4, '0');
    store.updateSession?.({ umask: normalized });
    return { stdout: '', stderr: '', exitCode: 0 };
  },
};
