import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const SIM_NOW = new Date(2026, 5, 10, 14, 30, 0); // Wed Jun 10 2026 14:30

export function formatAtTime(d: Date): string {
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${DAYS[d.getDay()]} ${MONTHS[d.getMonth()]} ${String(d.getDate()).padStart(2, ' ')} ${hh}:${mm}:${ss} ${d.getFullYear()}`;
}

export function parseAtTime(args: string[]): { when: Date; consumed: number } | { error: string } {
  const now = new Date(SIM_NOW.getTime());
  const joined = args.join(' ').trim().toLowerCase();
  if (!joined) return { error: '' };

  let m = joined.match(/^now\s*\+\s*(\d+)\s+(minute|minutes|min|hour|hours|day|days|week|weeks)s?\b/);
  if (m) {
    const n = parseInt(m[1], 10);
    const unit = m[2];
    const mult = unit.startsWith('min') ? 60000 : unit.startsWith('hour') ? 3600000 : unit.startsWith('day') ? 86400000 : 7 * 86400000;
    return { when: new Date(now.getTime() + n * mult), consumed: m[0].split(/\s+/).length };
  }
  if (joined.startsWith('now')) return { when: now, consumed: 1 };
  if (/\btomorrow\b/.test(joined)) {
    const d = new Date(now.getTime() + 86400000);
    return { when: d, consumed: args.findIndex((a) => a.toLowerCase() === 'tomorrow') + 1 };
  }
  if (/\bmidnight\b/.test(joined)) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
    return { when: d, consumed: args.findIndex((a) => a.toLowerCase() === 'midnight') + 1 };
  }
  if (/\bnoon\b/.test(joined)) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
    if (d.getTime() <= now.getTime()) d.setDate(d.getDate() + 1);
    return { when: d, consumed: args.findIndex((a) => a.toLowerCase() === 'noon') + 1 };
  }
  m = joined.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (m) {
    const hh = parseInt(m[1], 10);
    const mm = parseInt(m[2], 10);
    if (hh > 23 || mm > 59) return { error: args[0] };
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm, m[3] ? parseInt(m[3], 10) : 0);
    return { when: d, consumed: 1 };
  }
  return { error: args[0] };
}

export const at: CommandHandler = {
  name: 'at',
  execute: (args, flags = [], stdin) => {
    const store = useTerminalStore.getState() as any;
    const jobs: any[] = store.atJobs ?? [];

    if (flags.includes('-l')) {
      const lines = jobs.map((j) => `${j.id}\t${j.time} ${j.user}`);
      return { stdout: lines.join('\n') + (lines.length ? '\n' : ''), stderr: '', exitCode: 0 };
    }
    if (flags.includes('-d') || flags.includes('-r')) {
      const jobId = args[0];
      const idx = jobs.findIndex((j) => String(j.id) === jobId);
      if (idx < 0) return { stdout: '', stderr: `at: trabajo inexistente '${jobId ?? ''}'`, exitCode: 1 };
      jobs.splice(idx, 1);
      store.updateSession?.({ atJobs: [...jobs] });
      return { stdout: `job ${jobId} eliminado\n`, stderr: '', exitCode: 0 };
    }

    const unknown = flags.find((f) => !['-l', '-d', '-r', '-q'].includes(f));
    // -qX takes attached value; split flags make -q and -X separately -> ignore following dest letters
    const realUnknown = unknown && !(flags.includes('-q') && unknown !== '-q');
    if (realUnknown) {
      return { stdout: '', stderr: `at: opción desconocida '${unknown}'`, exitCode: 1 };
    }

    const parsed = parseAtTime(args);
    if ('error' in parsed) {
      return { stdout: '', stderr: `at: hora inválida '${parsed.error}'`, exitCode: 1 };
    }
    const rest = args.slice(parsed.consumed);
    const cmd = stdin?.trim() ? stdin.trim() : rest.join(' ');
    const timeStr = formatAtTime(parsed.when);
    const user = store.user || 'usuario';

    const existing = jobs.find((j) => j.time === timeStr);
    let id: number;
    if (existing) {
      existing.cmd = cmd || existing.cmd;
      existing.user = user;
      id = existing.id;
      store.updateSession?.({ atJobs: [...jobs] });
    } else {
      id = jobs.length > 0 ? Math.max(...jobs.map((j) => j.id)) + 1 : 1;
      jobs.push({ id, time: timeStr, cmd, user });
      store.updateSession?.({ atJobs: [...jobs] });
    }

    return {
      stdout: `warning: commands will be executed using /bin/sh\njob ${id} at ${timeStr}\n`,
      stderr: '', exitCode: 0,
    };
  },
};
