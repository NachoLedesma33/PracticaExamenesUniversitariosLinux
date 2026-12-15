import type { CommandHandler } from '../../types';
import { currentProcesses, saveProcesses, type ProcRow } from '../process-table';

interface PgrepOpts {
  full: boolean;
  ignoreCase: boolean;
  listName: boolean;
  listArgs: boolean;
  newest: boolean;
  oldest: boolean;
  exact: boolean;
  count: boolean;
  user?: string;
}

function commOf(cmd: string): string {
  const first = cmd.trim().split(/\s+/)[0] ?? '';
  const slash = first.lastIndexOf('/');
  return slash >= 0 ? first.slice(slash + 1) : first;
}

function parsePgrepArgs(args: string[], flags: string[]): { pattern?: string; opts: PgrepOpts } {
  const opts: PgrepOpts = {
    full: flags.includes('-f') || flags.includes('--full'),
    ignoreCase: flags.includes('-i') || flags.includes('--ignore-case'),
    listName: flags.includes('-l') || flags.includes('--list-name'),
    listArgs: flags.includes('-a') || flags.includes('--list-args'),
    newest: flags.includes('-n') || flags.includes('--newest'),
    oldest: flags.includes('-o') || flags.includes('--oldest'),
    exact: flags.includes('-x') || flags.includes('--exact'),
    count: flags.includes('-c') || flags.includes('--count'),
  };
  const rest = [...args];
  const uLong = flags.find((f) => f.startsWith('--euid=') || f.startsWith('--uid='));
  if (uLong) opts.user = uLong.slice(uLong.indexOf('=') + 1);
  else if (flags.includes('-u') || flags.includes('--euid') || flags.includes('--uid')) {
    if (rest.length > 0) opts.user = rest.shift();
  }
  const uAttached = flags.find((f) => /^-u(.+)$/.test(f) && f.length > 2);
  if (uAttached && !opts.user) opts.user = uAttached.slice(2);
  return { pattern: rest[0], opts };
}

function matchProcesses(pattern: string | undefined, opts: PgrepOpts): ProcRow[] | { error: string } {
  let procs = currentProcesses();
  if (opts.user !== undefined) {
    procs = procs.filter((p) => p.user === opts.user || String(p.uid) === opts.user);
  }
  if (pattern === undefined) return procs;
  let re: RegExp;
  try {
    re = new RegExp(opts.exact ? `^(?:${pattern})$` : pattern, opts.ignoreCase ? 'i' : '');
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
  return procs.filter((p) => re.test(opts.full ? p.cmd : commOf(p.cmd)));
}

function select(matches: ProcRow[], opts: PgrepOpts): ProcRow[] {
  if (opts.newest && matches.length > 0) {
    return [matches.reduce((a, b) => (b.pid > a.pid ? b : a))];
  }
  if (opts.oldest && matches.length > 0) {
    return [matches.reduce((a, b) => (b.pid < a.pid ? b : a))];
  }
  return matches;
}

export const pgrepCmd: CommandHandler = {
  name: 'pgrep',
  execute: (args, flags = []) => {
    const { pattern, opts } = parsePgrepArgs(args, flags);
    const result = matchProcesses(pattern, opts);
    if ('error' in result) {
      return { stdout: '', stderr: `pgrep: regex inválida '${pattern}': ${result.error}`, exitCode: 2 };
    }
    const chosen = select(result, opts);
    if (chosen.length === 0) return { stdout: '', stderr: '', exitCode: 1 };
    if (opts.count) return { stdout: `${chosen.length}\n`, stderr: '', exitCode: 0 };
    const lines = chosen.map((p) => {
      if (opts.listArgs) return `${p.pid} ${p.cmd}`;
      if (opts.listName) return `${p.pid} ${commOf(p.cmd)}`;
      return `${p.pid}`;
    });
    return { stdout: lines.join('\n') + '\n', stderr: '', exitCode: 0 };
  },
};

const SIGNALS: Record<number, string> = {
  1: 'SIGHUP', 2: 'SIGINT', 3: 'SIGQUIT', 6: 'SIGABRT', 9: 'SIGKILL',
  11: 'SIGSEGV', 14: 'SIGALRM', 15: 'SIGTERM', 17: 'SIGCHLD', 18: 'SIGCONT', 19: 'SIGSTOP',
};
const TERMINATING = new Set([1, 2, 3, 6, 9, 11, 14, 15]);

export const pkillCmd: CommandHandler = {
  name: 'pkill',
  execute: (args, flags = []) => {
    const { pattern, opts } = parsePgrepArgs(args, flags);

    let signal = 15;
    const sigFlag = flags.find((f) => /^-\d+$/.test(f));
    const sigLong = flags.find((f) => f.startsWith('--signal='));
    if (sigLong) signal = parseInt(sigLong.slice('--signal='.length), 10);
    else if (sigFlag) signal = parseInt(sigFlag.slice(1), 10);
    const signalName = SIGNALS[signal];
    if (!signalName) {
      return { stdout: '', stderr: `pkill: señal desconocida '${signal}'`, exitCode: 1 };
    }
    if (pattern === undefined && opts.user === undefined) {
      return { stdout: '', stderr: 'pkill: no se especificó patrón', exitCode: 1 };
    }

    const result = matchProcesses(pattern, opts);
    if ('error' in result) {
      return { stdout: '', stderr: `pkill: regex inválida '${pattern}': ${result.error}`, exitCode: 2 };
    }
    const chosen = select(result, opts);
    if (chosen.length === 0) return { stdout: '', stderr: '', exitCode: 1 };

    const errs: string[] = [];
    const procs = [...currentProcesses()];
    let changed = false;
    let acted = false;
    for (const target of chosen) {
      if (target.pid === 1) {
        errs.push(`pkill: no se puede enviar ${signalName} al PID 1 (init)`);
        continue;
      }
      const idx = procs.findIndex((r) => r.pid === target.pid);
      if (idx < 0) continue;
      acted = true;
      if (TERMINATING.has(signal)) {
        procs.splice(idx, 1);
        changed = true;
      } else if (signal === 19) {
        procs[idx] = { ...procs[idx]!, stat: 'T' + procs[idx]!.stat.slice(1) };
        changed = true;
      } else if (signal === 18 && procs[idx]!.stat.startsWith('T')) {
        procs[idx] = { ...procs[idx]!, stat: 'S' + procs[idx]!.stat.slice(1) };
        changed = true;
      }
    }
    if (changed) saveProcesses(procs);
    return { stdout: '', stderr: errs.join('\n'), exitCode: acted ? 0 : 1 };
  },
};
