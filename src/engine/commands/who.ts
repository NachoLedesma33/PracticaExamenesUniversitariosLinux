import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';

export const who: CommandHandler = {
  name: 'who',
  execute: (_args, flags) => {
    const store = useTerminalStore.getState() as any;
    const sessions = store.sessions ?? [];
    if (flags.includes('-q') || flags.includes('--count')) {
      const lines = sessions.map((s: any) => s.user);
      return { stdout: [...lines, `# usuarios=${sessions.length}`].join('\n') + '\n', stderr: '', exitCode: 0 };
    }
    const lines = sessions.map((s: any) => `${s.user} ${s.tty} ${s.loginAt} (${s.host ?? 'sopractica'})`);
    return { stdout: lines.join('\n') + (lines.length ? '\n' : ''), stderr: '', exitCode: 0 };
  },
};
