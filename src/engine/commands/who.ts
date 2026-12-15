import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';

export const who: CommandHandler = {
  name: 'who',
  execute: (_args, flags) => {
    const store = useTerminalStore.getState();
    const sessions = store.sessions ?? [];
    if (flags.includes('-q') || flags.includes('--count')) {
      const lines = sessions.map((s) => s.user);
      return { stdout: [...lines, `# usuarios=${sessions.length}`].join('\n') + '\n', stderr: '', exitCode: 0 };
    }
    const userW = Math.max(1, ...sessions.map((s) => s.user.length));
    const ttyW = Math.max(1, ...sessions.map((s) => s.tty.length));
    const lines = sessions.map((s) => `${s.user.padEnd(userW)} ${s.tty.padEnd(ttyW)} ${s.loginAt} (${s.host ?? 'sopractica'})`);
    return { stdout: lines.join('\n') + (lines.length ? '\n' : ''), stderr: '', exitCode: 0 };
  },
};
