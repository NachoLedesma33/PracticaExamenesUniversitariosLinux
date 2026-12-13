import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';

export const logout: CommandHandler = {
  name: 'logout',
  execute: () => {
    const store = useTerminalStore.getState() as any;
    const user = store.user;
    const sessions = (store.sessions ?? []).filter((s: any) => s.user !== user);
    store.updateSession?.({ sessions });
    store.setUser?.('');
    return { stdout: `logout\nHa cerrado la sesión de ${user}.\n`, stderr: '', exitCode: 0 };
  },
};
