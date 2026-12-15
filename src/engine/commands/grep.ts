import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import type { StoreType } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';
import { canRead } from '../access';
import { pathErrorKind, PATH_ERROR_MESSAGES } from '../path-error';
import { ansiWrap, resolveColor, type ColorContext } from '../../utils/ansi';

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

interface GrepOpts {
  ignoreCase: boolean;
  count: boolean;
  invert: boolean;
  quiet: boolean;
  lineNumber: boolean;
  fixed: boolean;
  extended: boolean;
  filesWithMatches: boolean;
  color: boolean;
}

function makeRegex(patterns: string[], opts: GrepOpts): RegExp | null {
  try {
    const parts = patterns.map((p) => (opts.fixed ? escapeRegExp(p) : p));
    return new RegExp(parts.join('|'), opts.ignoreCase ? 'i' : '');
  } catch {
    return null;
  }
}

function processText(text: string, regex: RegExp, opts: GrepOpts, prefix: string): { lines: string[]; count: number } {
  const rawLines = text.split('\n');
  const out: string[] = [];
  let count = 0;
  // Clon global para resaltar cada match de la línea (color GREP_COLORS mt=01;31).
  const hlRegex = opts.color && !opts.invert
    ? new RegExp(regex.source, regex.flags.includes('g') ? regex.flags : regex.flags + 'g')
    : null;
  const highlight = (line: string): string =>
    hlRegex ? line.replace(hlRegex, (m) => (m ? ansiWrap(m, '01;31') : m)) : line;
  rawLines.forEach((line, idx) => {
    const matched = regex.test(line);
    regex.lastIndex = 0;
    if (opts.invert ? !matched : matched) {
      count++;
      if (!opts.quiet && !opts.count && !opts.filesWithMatches) {
        // Prefijo coloreado como GNU: archivo magenta (fn=01;35), nro cyan (ln=01;36).
        const filePart = opts.color && prefix ? `${ansiWrap(prefix.slice(0, -1), '01;35')}:` : prefix;
        const num = opts.lineNumber
          ? (opts.color ? `${ansiWrap(String(idx + 1), '01;36')}:` : `${idx + 1}:`)
          : '';
        out.push(`${filePart}${num}${highlight(line)}`);
      }
    }
  });
  return { lines: out, count };
}

function grepImpl(args: string[], flags: string[], stdin: string | undefined, ctx?: ColorContext, preset?: Partial<GrepOpts>): { stdout: string; stderr: string; exitCode: number } {
  const store = useTerminalStore.getState();
  const opts: GrepOpts = {
    ignoreCase: flags.includes('-i') || flags.includes('--ignore-case') || !!preset?.ignoreCase,
    count: flags.includes('-c') || flags.includes('--count'),
    invert: flags.includes('-v') || flags.includes('--invert-match'),
    quiet: flags.includes('-q') || flags.includes('--quiet') || !!preset?.quiet,
    lineNumber: flags.includes('-n') || flags.includes('--line-number'),
    fixed: flags.includes('-F') || flags.includes('--fixed-strings') || !!preset?.fixed,
    extended: flags.includes('-E') || flags.includes('--extended-regexp') || !!preset?.extended,
    filesWithMatches: flags.includes('-l'),
    color: resolveColor(flags, ctx, true),
    ...preset,
  };
  const recursive = flags.includes('-r') || flags.includes('-R') || flags.includes('--recursive');
  const fromFile = flags.includes('-f') || flags.includes('--file');

  const rest = [...args];
  let patterns: string[];

  if (fromFile) {
    const patFile = rest.shift();
    if (!patFile) return { stdout: '', stderr: 'grep: falta un archivo de patrones', exitCode: 2 };
    const patResolved = resolvePath(store.cwd, patFile);
    const content = store.readFile(patResolved);
    if (content === null) {
      if (store.getNodeResolved(patResolved)?.type === 'd') {
        return { stdout: '', stderr: `grep: ${patFile}: Es un directorio`, exitCode: 2 };
      }
      const kind = pathErrorKind(store, patResolved, patFile) ?? 'ENOENT';
      return { stdout: '', stderr: `grep: ${patFile}: ${PATH_ERROR_MESSAGES[kind]}`, exitCode: 2 };
    }
    patterns = content.split('\n').filter((l) => l.length > 0);
    if (patterns.length === 0) patterns = [''];
  } else {
    if (rest.length < 1) return { stdout: '', stderr: 'grep: falta un patrón', exitCode: 1 };
    patterns = [rest.shift()!];
  }

  const regex = makeRegex(patterns, opts);
  if (!regex) return { stdout: '', stderr: `grep: expresión regular inválida: ${patterns.join('|')}`, exitCode: 2 };

  const files = rest;

  const runTargets = (targets: string[], displayNames?: string[], initialErrs: string[] = []): { stdout: string; stderr: string; exitCode: number } => {
    const out: string[] = [];
    const errs: string[] = [...initialErrs];
    let total = 0;
    targets.forEach((file, ti) => {
      const display = displayNames?.[ti] ?? file;
      const node = store.getNodeResolved(file);
      if (!node) {
        const kind = pathErrorKind(store, file, display) ?? 'ENOENT';
        errs.push(`grep: ${display}: ${PATH_ERROR_MESSAGES[kind]}`);
        return;
      }
      if (node.type === 'd') {
        errs.push(`grep: ${display}: Es un directorio`);
        return;
      }
      if (!canRead(node.permissions)) {
        errs.push(`grep: ${display}: Permission denied`);
        return;
      }
      const content = node.content ?? '';
      const prefix = targets.length > 1 || recursive ? `${display}:` : opts.lineNumber && targets.length > 1 ? `${display}:` : '';
      const withLine = opts.lineNumber ? (targets.length > 1 ? `${display}:` : '') : prefix;
      void withLine;
      const res = processText(content, regex, opts, opts.lineNumber && targets.length > 1 ? `${display}:` : prefix);
      total += res.count;
      const shownName = opts.color ? ansiWrap(display, '01;35') : display;
      if (opts.filesWithMatches) {
        if (res.count > 0) out.push(shownName);
      } else if (opts.count) {
        out.push(targets.length > 1 ? `${shownName}:${res.count}` : `${res.count}`);
      } else {
        out.push(...res.lines);
      }
    });
    if (opts.quiet) return { stdout: '', stderr: errs.join('\n'), exitCode: errs.length > 0 ? 2 : (total > 0 ? 0 : 1) };
    return { stdout: out.join('\n') + (out.length ? '\n' : ''), stderr: errs.join('\n'), exitCode: errs.length > 0 ? 2 : (total === 0 ? 1 : 0) };
  };

  if (files.length === 0 && recursive) {
    const targets = findAllFiles(store.cwd, store);
    const rel = (p: string) => p.startsWith(store.cwd + '/') ? p.slice(store.cwd.length + 1) : (p === store.cwd ? '.' : p);
    return runTargets(targets, targets.map(rel));
  }

  if (files.length === 0) {
    if (stdin === undefined) {
      return { stdout: '', stderr: 'grep: falta un archivo', exitCode: 1 };
    }
    const res = processText(stdin, regex, opts, '');
    if (opts.quiet) return { stdout: '', stderr: '', exitCode: res.count > 0 ? 0 : 1 };
    if (opts.count) return { stdout: `${res.count}\n`, stderr: '', exitCode: res.count === 0 ? 1 : 0 };
    if (opts.filesWithMatches) return { stdout: '', stderr: '', exitCode: res.count > 0 ? 0 : 1 };
    return { stdout: res.lines.join('\n') + (res.lines.length ? '\n' : ''), stderr: '', exitCode: res.count === 0 ? 1 : 0 };
  }

  // Archivos explícitos: con -r un directorio se expande recursivamente
  // (GNU grep -r PATRON DIR); sin -r es error EISDIR exit 2.
  const expanded: { resolved: string; display: string }[] = [];
  const preErrs: string[] = [];
  for (const f of files) {
    const resolved = resolvePath(store.cwd, f);
    const node = store.getNode(resolved);
    const resolvedNode = store.getNodeResolved(resolved);
    if (!node && !resolvedNode) {
      const kind = pathErrorKind(store, resolved, f) ?? 'ENOENT';
      preErrs.push(`grep: ${f}: ${PATH_ERROR_MESSAGES[kind]}`);
      continue;
    }
    if (recursive && resolvedNode?.type === 'd') {
      const baseDisplay = f === '.' ? '.' : f.replace(/\/+$/, '');
      for (const fp of findAllFiles(resolved, store)) {
        expanded.push({ resolved: fp, display: `${baseDisplay}/${fp.slice(resolved.length + 1)}` });
      }
      continue;
    }
    if (!recursive && resolvedNode?.type === 'd') {
      preErrs.push(`grep: ${f}: Es un directorio`);
      continue;
    }
    expanded.push({ resolved, display: f });
  }
  return runTargets(expanded.map((t) => t.resolved), expanded.map((t) => t.display), preErrs);
}

export const grep: CommandHandler = {
  name: 'grep',
  execute: (args, flags, stdin, ctx) => grepImpl(args, flags, stdin, ctx),
};

export const egrep: CommandHandler = {
  name: 'egrep',
  execute: (args, flags, stdin, ctx) => grepImpl(args, flags, stdin, ctx, { extended: true }),
};

export const fgrep: CommandHandler = {
  name: 'fgrep',
  execute: (args, flags, stdin, ctx) => grepImpl(args, flags, stdin, ctx, { fixed: true }),
};

function findAllFiles(dir: string, store: StoreType): string[] {
  const results: string[] = [];
  const entries = store.listDir(dir);
  if (!entries) return results;
  for (const entry of entries) {
    const full = dir + '/' + entry;
    const node = store.getNode(full);
    if (node?.type === 'd') results.push(...findAllFiles(full, store));
    else results.push(full);
  }
  return results;
}
