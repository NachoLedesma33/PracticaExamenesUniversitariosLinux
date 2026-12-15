import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import type { StoreType } from '../../store/useTerminalStore';

function logMessage(store: StoreType, prefix: string, msg: string) {
  store.updateSession?.({ messagesLog: [...(store.messagesLog ?? []), `${prefix}: ${msg}`] });
}

export const wall: CommandHandler = {
  name: 'wall',
  execute: (args, _flags, stdin) => {
    const store = useTerminalStore.getState();
    const msg = stdin?.trim() ? stdin.trim() : args.join(' ');
    if (!msg) return { stdout: '', stderr: 'wall: falta el mensaje', exitCode: 1 };
    logMessage(store, 'wall', msg);
    return { stdout: '', stderr: '', exitCode: 0 };
  },
};

export const rwall: CommandHandler = {
  name: 'rwall',
  execute: (args, _flags, stdin) => {
    const store = useTerminalStore.getState();
    const msg = stdin?.trim() ? stdin.trim() : args.join(' ');
    if (!msg) return { stdout: '', stderr: 'rwall: falta el mensaje', exitCode: 1 };
    logMessage(store, 'rwall', msg);
    return { stdout: '', stderr: '', exitCode: 0 };
  },
};

export const writeCmd: CommandHandler = {
  name: 'write',
  execute: (args, _flags, stdin) => {
    const store = useTerminalStore.getState();
    const user = args[0];
    if (!user) return { stdout: '', stderr: 'write: falta el usuario destino', exitCode: 1 };
    if (!(store.sessions ?? []).some((s) => s.user === user)) {
      return { stdout: '', stderr: `write: ${user} no está conectado a ninguna terminal`, exitCode: 1 };
    }
    if (!store.mesgEnabled) {
      return { stdout: '', stderr: `write: ${user} ha deshabilitado los mensajes (mesg n)`, exitCode: 1 };
    }
    const msg = stdin?.trim() ? stdin.trim() : args.slice(1).join(' ');
    if (!msg) return { stdout: '', stderr: 'write: falta el mensaje', exitCode: 1 };
    const mailboxes = { ...(store.mailboxes ?? {}) };
    mailboxes[user] = (mailboxes[user] ?? '') + msg + '\n';
    store.updateSession?.({ mailboxes });
    logMessage(store, `write:${user}`, msg);
    return { stdout: '', stderr: '', exitCode: 0 };
  },
};

export const mesg: CommandHandler = {
  name: 'mesg',
  execute: (args) => {
    const store = useTerminalStore.getState();
    const arg = (args[0] ?? '').toLowerCase();
    if (!arg) {
      return { stdout: `is ${store.mesgEnabled ? 'y' : 'n'}\n`, stderr: '', exitCode: 0 };
    }
    if (['y', 'yes'].includes(arg)) {
      store.updateSession?.({ mesgEnabled: true });
      return { stdout: '', stderr: '', exitCode: 0 };
    }
    if (['n', 'no'].includes(arg)) {
      store.updateSession?.({ mesgEnabled: false });
      return { stdout: '', stderr: '', exitCode: 0 };
    }
    return { stdout: '', stderr: `mesg: uso: mesg [y|n]`, exitCode: 1 };
  },
};

export const mail: CommandHandler = {
  name: 'mail',
  execute: (args, flags, stdin) => {
    const store = useTerminalStore.getState();
    const rest = [...args];
    let subject = '';
    if (flags.includes('-s')) {
      subject = rest.shift() ?? '';
    }
    const sFlag = flags.find((f) => /^-s.+/.test(f) && !f.startsWith('--'));
    if (sFlag && flags.length > 0 && !flags.includes('-s')) {
      // forma pegada -sAsunto llega partida por el parser; ignorar
    }
    const dest = rest.shift();
    if (!dest) return { stdout: '', stderr: 'mail: falta el destinatario', exitCode: 1 };
    const body = stdin?.trim() ? stdin.trim() : rest.join(' ');
    const mailboxes = { ...(store.mailboxes ?? {}) };
    const entry = `${subject ? `Subject: ${subject}\n\n` : ''}${body}\n---\n`;
    mailboxes[dest] = (mailboxes[dest] ?? '') + entry;
    store.updateSession?.({ mailboxes });
    return { stdout: '', stderr: '', exitCode: 0 };
  },
};
