import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';

export const shutdown: CommandHandler = {
  name: 'shutdown',
  execute: (args, flags = []) => {
    const store = useTerminalStore.getState() as any;

    if (flags.includes('-c') || flags.includes('--cancel')) {
      if (!store.scheduledShutdown) {
        return { stdout: '', stderr: 'shutdown: no hay apagado programado', exitCode: 1 };
      }
      store.updateSession?.({ scheduledShutdown: null });
      return { stdout: '', stderr: 'Cancelled scheduled shutdown.\n', exitCode: 0 };
    }

    const reboot = flags.includes('-r') || flags.includes('--reboot');
    const halt = flags.includes('-h') || flags.includes('--halt') || flags.includes('-P');
    const timeArg = args.find((a) => a === 'now' || /^\+\d+$/.test(a) || /^([01]\d|2[0-3]):[0-5]\d$/.test(a));
    const messageArgs = args.filter((a) => a !== timeArg);
    const message = messageArgs.join(' ');

    let when = 'now';
    if (timeArg === 'now' || timeArg === undefined) when = 'now';
    else if (/^\+\d+$/.test(timeArg)) when = timeArg;
    else when = timeArg;

    const scheduled = `${reboot ? 'reboot' : halt ? 'halt' : 'shutdown'} ${when}${message ? `: ${message}` : ''}`;
    store.updateSession?.({ scheduledShutdown: scheduled });

    const verb = reboot ? 'Reinicio' : 'Apagado';
    const msg = when === 'now' ? `${verb} inmediato programado.` : `${verb} programado para ${when}.`;
    return {
      stdout: message ? `${message}\n` : '',
      stderr: `Shutdown: ${msg}\n`,
      exitCode: 0,
    };
  },
};
