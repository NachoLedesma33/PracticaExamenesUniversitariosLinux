import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { SERVICES, normalizeUnit } from '../services';
import { formatSyslogStamp } from '../../utils/sim-clock';

/**
 * Fase 3 — journalctl: une las entradas de arranque del sistema, las
 * acciones de systemctl registradas en sesión (journalLog) y los mensajes
 * de wall/write (messagesLog), todo en formato de journal real.
 */
function journalSeed(bootAt: number, host: string): string[] {
  const at = (offsetSec: number) => formatSyslogStamp(bootAt + offsetSec * 1000);
  return [
    `${at(0)} ${host} systemd[1]: systemd 255 running in system mode`,
    `${at(1)} ${host} systemd[1]: Started Daily apt download activities.`,
    `${at(2)} ${host} systemd[1]: Started OpenBSD Secure Shell server.`,
    `${at(2)} ${host} systemd[1]: Started Regular background program processing deferred jobs.`,
    `${at(3)} ${host} sshd[812]: Server listening on 0.0.0.0 port 22.`,
    `${at(4)} ${host} cron[900]: (CRON) INFO (pidfile fd = 3)`,
    `${at(5)} ${host} login[1234]: pam_unix(login:session): session opened for user usuario(uid=1000)`,
    `${at(300)} ${host} sshd[812]: Accepted publickey for usuario from 192.168.0.5 port 51234 ssh2`,
  ];
}

function wallEntry(raw: string, currentUser: string): string {
  const sep = raw.indexOf(': ');
  const src = sep > 0 ? raw.slice(0, sep) : 'wall';
  const msg = sep > 0 ? raw.slice(sep + 2) : raw;
  const colon = src.indexOf(':');
  const user = colon > 0 ? src.slice(0, colon) : currentUser;
  const dest = colon > 0 ? src.slice(colon + 1) : '';
  const cmd = dest ? `write:${dest}` : src;
  const host = useTerminalStore.getState().hostname ?? 'sopractica';
  return `${formatSyslogStamp(Date.now())} ${host} ${cmd}: Broadcast message from ${user}${dest ? ` (${dest})` : ''}: ${msg}`;
}

function allEntries(): string[] {
  const store = useTerminalStore.getState();
  const session = (store.journalLog ?? []).map((l) => l);
  const walls = (store.messagesLog ?? []).map((raw) => wallEntry(raw, store.user));
  return [...journalSeed(store.bootAt ?? Date.now(), store.hostname ?? 'sopractica'), ...session, ...walls];
}

const LEVEL_WORDS: Record<string, string[]> = {
  emerg: ['emergency'], alert: ['alert'], crit: ['critical', 'failed'],
  err: ['error', 'failed'], warning: ['warning', 'failed'], notice: ['notice'],
  info: ['started', 'stopped', 'listening', 'info'], debug: [],
};

export const journalctlCmd: CommandHandler = {
  name: 'journalctl',
  execute: (args, flags) => {
    const rest = [...args];
    let lines: number | undefined;
    let unitFilter: string | null = null;
    let priority: string | null = null;

    const takeValue = (flag: string, attached: string | undefined): string | undefined => {
      if (attached !== undefined) return attached;
      if (flag === '-n' || flag === '--lines' || flag === '-u' || flag === '--unit' || flag === '-p' || flag === '--priority') {
        return rest.shift();
      }
      return undefined;
    };

    for (const flag of flags) {
      const m = flag.match(/^(-n|--lines)(?:=|(\d+))?(.*)$/);
      if (flag === '-n' || flag === '--lines' || m) {
        const attached = flag.includes('=') ? flag.split('=')[1] : (flag.match(/\d+/)?.[0] ?? undefined);
        const v = attached ?? takeValue(flag.startsWith('--') ? '--lines' : '-n', undefined);
        if (v !== undefined) lines = Number(v);
        continue;
      }
      if (flag === '-u' || flag === '--unit' || /^-u.+/.test(flag) || flag.startsWith('--unit=')) {
        const v = flag.includes('=') ? flag.split('=')[1] : (/^-u(.+)/.exec(flag)?.[1] ?? takeValue('-u', undefined));
        if (v) unitFilter = v;
        continue;
      }
      if (flag === '-p' || flag === '--priority' || /^-p.+/.test(flag) || flag.startsWith('--priority=')) {
        const v = flag.includes('=') ? flag.split('=')[1] : (/^-p(.+)/.exec(flag)?.[1] ?? takeValue('-p', undefined));
        if (v) priority = v.toLowerCase();
        continue;
      }
      // --no-pager y demás largas permitidas: sin efecto en el simulador.
    }

    let entries = allEntries();
    if (unitFilter) {
      const unit = normalizeUnit(unitFilter);
      const def = SERVICES.find((s) => s.unit === unit);
      const needle = def ? def.procCmd : unit.replace(/\.service$/, '');
      entries = entries.filter((e) => e.includes(needle) || e.includes(unit));
    }
    if (priority) {
      const words = LEVEL_WORDS[priority] ?? [priority];
      entries = entries.filter((e) => words.some((w) => e.toLowerCase().includes(w)));
    }
    if (lines !== undefined && Number.isInteger(lines)) {
      entries = lines <= 0 ? [] : entries.slice(-lines);
    }

    void rest;
    return {
      stdout: entries.length ? entries.join('\n') + '\n' : '-- No entries --\n',
      stderr: '',
      exitCode: 0,
    };
  },
};
