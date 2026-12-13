import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';

export const sync: CommandHandler = {
  name: 'sync',
  execute: () => {
    const store = useTerminalStore.getState() as any;
    store.updateSession?.({ lastSyncAt: Date.now() });
    return { stdout: '', stderr: '', exitCode: 0 };
  },
};
