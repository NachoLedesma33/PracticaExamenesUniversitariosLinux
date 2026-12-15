import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';
import { executeCommand } from '../executor';
import { pathErrorKind, PATH_ERROR_MESSAGES } from '../path-error';

/**
 * Fase 5 — `xargs` del simulador.
 * Lee ítems de stdin (o de -a ARCHIVO), los parte por espacios/comillas
 * (o por -0/-d) y ejecuta el comando con los ítems como argumentos.
 * Opciones: -n N, -L N, -s N, -0, -d DELIM, -I STR, -i[STR], -r, -t,
 * -e[EOF], -a ARCHIVO, -P N (se acepta; se corre en serie).
 * Sin spec en flag-policy (exento): las flags posteriores al comando
 * interno pertenecen a ese comando (p. ej. `xargs ls -l`), no a xargs;
 * acá se reconocen las propias y el resto se reenvía al comando.
 * Código de salida GNU: 123 si alguna invocación falló (124 si salía 255).
 */

function quoteArg(arg: string): string {
  return /^[A-Za-z0-9_.\-:/=+{}%]+$/.test(arg)
    ? arg
    : `'${arg.replace(/'/g, `'\\''`)}'`;
}

function buildCommand(argv: string[]): string {
  return argv.map(quoteArg).join(' ');
}

/** Tokenización GNU por defecto: espacios/blancos separan; comillas y \ protegen. */
function tokenizeItems(text: string): { items: string[] } | { error: string } {
  const items: string[] = [];
  let current = '';
  let hasCurrent = false;
  let quote: string | null = null;
  for (let i = 0; i < text.length; i++) {
    const c = text[i] ?? '';
    if (quote === "'") {
      if (c === "'") quote = null;
      else current += c;
      continue;
    }
    if (quote === '"') {
      if (c === '"') quote = null;
      else if (c === '\\' && (text[i + 1] === '"' || text[i + 1] === '\\')) current += text[++i] ?? '';
      else current += c;
      continue;
    }
    if (c === "'" || c === '"') { quote = c; hasCurrent = true; continue; }
    if (c === '\\') {
      if (i + 1 < text.length) current += text[++i] ?? '';
      hasCurrent = true;
      continue;
    }
    if (c === ' ' || c === '\t' || c === '\n' || c === '\r') {
      if (hasCurrent) { items.push(current); current = ''; hasCurrent = false; }
      continue;
    }
    current += c;
    hasCurrent = true;
  }
  if (quote === "'") return { error: 'xargs: comilla simple sin cerrar' };
  if (quote === '"') return { error: 'xargs: comilla doble sin cerrar' };
  if (hasCurrent) items.push(current);
  return { items };
}

function splitByDelim(text: string, delim: string): string[] {
  if (text === '') return [];
  const parts = text.split(delim);
  if (parts.length > 0 && parts[parts.length - 1] === '') parts.pop();
  return parts;
}

function interpretDelim(raw: string): string {
  if (raw === '\\n') return '\n';
  if (raw === '\\t') return '\t';
  if (raw === '\\0') return '\0';
  if (raw === '\\\\') return '\\';
  return raw.charAt(0);
}

interface XargsOpts {
  replace?: string;
  maxArgs?: number;
  maxLines?: number;
  maxChars?: number;
  nullDelim: boolean;
  delim: string | null;
  noRunIfEmpty: boolean;
  verbose: boolean;
  fromFile?: string;
  eofStr?: string | null;
  commandFlags: string[];
}

const NO_VALUE_LONGS: Record<string, keyof XargsOpts | ''> = {
  '--no-run-if-empty': 'noRunIfEmpty',
  '--verbose': 'verbose',
  '--null': 'nullDelim',
  '--exit': '',
  '--interactive': '',
};

export const xargsCmd: CommandHandler = {
  name: 'xargs',
  execute: (args, flags, stdin) => {
    const store = useTerminalStore.getState();
    const opts: XargsOpts = {
      nullDelim: false, delim: null, noRunIfEmpty: false, verbose: false, commandFlags: [],
    };
    let argIdx = 0;
    const warnings: string[] = [];
    // GNU: --max-lines y --replace/-I/-i son mutuamente excluyentes; gana el
    // último en la línea de comando, con warning por stderr.
    const setMaxLines = (v: number): void => {
      if (opts.replace !== undefined) {
        warnings.push('xargs: warning: options --replace and -L are mutually exclusive, ignoring previous --replace value');
        opts.replace = undefined;
      }
      opts.maxLines = v;
    };
    const setReplace = (v: string): void => {
      if (opts.maxLines !== undefined) {
        warnings.push('xargs: warning: options --max-lines and --replace/-I/-i are mutually exclusive, ignoring previous --max-lines value');
        opts.maxLines = undefined;
      }
      opts.replace = v;
    };

    const takeValue = (kind: 'number' | 'any' | 'replace'): string | undefined => {
      const candidate = args[argIdx];
      if (candidate === undefined) return undefined;
      const remaining = args.length - argIdx;
      if (kind === 'number') {
        if (!/^\d+$/.test(candidate)) return undefined;
        argIdx++;
        return candidate;
      }
      if (kind === 'replace') {
        if (remaining >= 2 || candidate === '{}' || candidate === '%' || candidate.length <= 2) {
          argIdx++;
          return candidate;
        }
        return undefined;
      }
      // any: hace falta que quede al menos el comando después
      if (remaining >= 2) { argIdx++; return candidate; }
      return undefined;
    };

    const missing = (flag: string) => ({
      stdout: '', stderr: [...warnings, `xargs: la opción '${flag}' necesita un argumento`].join('\n'), exitCode: 1,
    });

    for (const token of flags) {
      if (token.startsWith('--')) {
        const eq = token.indexOf('=');
        const base = eq === -1 ? token : token.slice(0, eq);
        const attached = eq === -1 ? undefined : token.slice(eq + 1);
        const takeLong = (kind: 'number' | 'any' | 'replace'): string | undefined =>
          attached !== undefined ? attached : takeValue(kind);
        if (base === '--max-args') { const v = takeLong('number'); if (v === undefined) return missing(base); opts.maxArgs = parseInt(v, 10); }
        else if (base === '--max-lines') { const v = takeLong('number'); if (v === undefined) return missing(base); setMaxLines(parseInt(v, 10)); }
        else if (base === '--max-chars') { const v = takeLong('number'); if (v === undefined) return missing(base); opts.maxChars = parseInt(v, 10); }
        else if (base === '--max-procs') { takeLong('any'); }
        else if (base === '--replace') { const v = attached !== undefined ? attached : takeValue('replace'); setReplace(v ?? '{}'); }
        else if (base === '--delimiter') { const v = takeLong('any'); if (v === undefined) return missing(base); opts.delim = interpretDelim(v); }
        else if (base === '--arg-file') { const v = takeLong('any'); if (v === undefined) return missing(base); opts.fromFile = v; }
        else if (base === '--eof') { opts.eofStr = attached ?? takeValue('any') ?? null; }
        else if (base in NO_VALUE_LONGS) {
          const key = NO_VALUE_LONGS[base];
          if (key === 'noRunIfEmpty') opts.noRunIfEmpty = true;
          else if (key === 'verbose') opts.verbose = true;
          else if (key === 'nullDelim') opts.nullDelim = true;
        } else {
          opts.commandFlags.push(token);
        }
        continue;
      }
      if (!token.startsWith('-') || token === '-') { opts.commandFlags.push(token); continue; }
      // Forma corta: el parser ya separa combinadas (-0r) salvo pegadas con dígito.
      let consumedAttached = false;
      for (let ci = 1; ci < token.length; ci++) {
        const ch = token[ci] ?? '';
        const rest = token.slice(ci + 1);
        if (ch === 'r' || ch === 'x' || ch === 'p') {
          if (ch === 'r') opts.noRunIfEmpty = true;
          consumedAttached = false;
        } else if (ch === 't') opts.verbose = true;
        else if (ch === '0') opts.nullDelim = true;
        else if (ch === 'n' || ch === 'L' || ch === 's' || ch === 'P') {
          const v = rest !== '' ? rest : takeValue('number');
          if (v === undefined) {
            // Sin valor plausible delante, la flag pertenece al comando interno
            // (p. ej. `xargs cat -n`): el parser no conserva la posición.
            if (args.length > argIdx) { opts.commandFlags.push('-' + ch); break; }
            return missing('-' + ch);
          }
          if (ch === 'n') opts.maxArgs = parseInt(v, 10);
          else if (ch === 'L') setMaxLines(parseInt(v, 10));
          else if (ch === 's') opts.maxChars = parseInt(v, 10);
          consumedAttached = rest !== '';
          break;
        } else if (ch === 'I') {
          const v = rest !== '' ? rest : takeValue('replace');
          setReplace(v ?? '{}');
          consumedAttached = rest !== '';
          break;
        } else if (ch === 'i') {
          setReplace(rest !== '' ? rest : (takeValue('replace') ?? '{}'));
          consumedAttached = rest !== '';
          break;
        } else if (ch === 'd') {
          const v = rest !== '' ? rest : takeValue('any');
          if (v === undefined) {
            if (args.length > argIdx) { opts.commandFlags.push('-d'); break; }
            return missing('-d');
          }
          opts.delim = interpretDelim(v);
          consumedAttached = rest !== '';
          break;
        } else if (ch === 'a') {
          const v = rest !== '' ? rest : takeValue('any');
          if (v === undefined) {
            if (args.length > argIdx) { opts.commandFlags.push('-a'); break; }
            return missing('-a');
          }
          opts.fromFile = v;
          consumedAttached = rest !== '';
          break;
        } else if (ch === 'e') {
          opts.eofStr = rest !== '' ? rest : (takeValue('any') ?? null);
          consumedAttached = rest !== '';
          break;
        } else {
          opts.commandFlags.push('-' + ch);
        }
      }
      void consumedAttached;
    }

    const command = args.slice(argIdx);
    const baseArgv = command.length > 0 ? [...command, ...opts.commandFlags] : ['echo', ...opts.commandFlags];

    // Entrada: archivo -a o stdin.
    let text: string;
    if (opts.fromFile !== undefined) {
      const resolved = resolvePath(store.cwd, opts.fromFile);
      const node = store.getNodeResolved(resolved);
      if (!node) {
        const kind = pathErrorKind(store, resolved, opts.fromFile) ?? 'ENOENT';
        return { stdout: '', stderr: `xargs: ${opts.fromFile}: ${PATH_ERROR_MESSAGES[kind]}`, exitCode: 1 };
      }
      if (node.type === 'd') return { stdout: '', stderr: `xargs: ${opts.fromFile}: Es un directorio`, exitCode: 1 };
      text = node.content ?? '';
    } else {
      text = stdin ?? '';
    }

    // Ítems según modo (con -I: por línea; -0/-d: por delimitador; si no: tokens).
    let items: string[];
    let lineGroups: string[][] | null = null;
    if (opts.replace !== undefined && !opts.nullDelim && opts.delim === null) {
      const rawLines = text === '' ? [] : text.split('\n');
      if (rawLines.length > 0 && rawLines[rawLines.length - 1] === '') rawLines.pop();
      items = rawLines.map((l) => l.replace(/^\s+/, '')).filter((l) => l.trim() !== '');
      lineGroups = items.map((it) => [it]);
    } else if (opts.nullDelim) {
      items = splitByDelim(text, '\0');
    } else if (opts.delim !== null) {
      items = splitByDelim(text, opts.delim);
    } else if (opts.maxLines !== undefined) {
      const tok = tokenizeItems(text);
      if ('error' in tok) return { stdout: '', stderr: tok.error, exitCode: 1 };
      items = tok.items;
      // Agrupar por cantidad de ítems tokenizados en cada línea original.
      lineGroups = [];
      const rawLines = text.split('\n');
      let cursor = 0;
      for (const rawLine of rawLines) {
        const lt = tokenizeItems(rawLine);
        const lineItems = 'items' in lt ? lt.items : [];
        if (lineItems.length > 0) {
          lineGroups.push(items.slice(cursor, cursor + lineItems.length));
          cursor += lineItems.length;
        }
      }
      if (lineGroups.length === 0 && items.length > 0) lineGroups = [items];
    } else {
      const tok = tokenizeItems(text);
      if ('error' in tok) return { stdout: '', stderr: tok.error, exitCode: 1 };
      items = tok.items;
    }

    if (opts.eofStr) {
      const cut = items.indexOf(opts.eofStr);
      if (cut !== -1) items = items.slice(0, cut);
      if (lineGroups) lineGroups = lineGroups.filter((g) => !g.includes(opts.eofStr as string));
    }

    const runOne = (argv: string[]): { stdout: string; stderr: string; exitCode: number } => {
      const cmdStr = buildCommand(argv);
      const r = executeCommand(cmdStr, { skipStringExpansion: true });
      return {
        stdout: r.stdout,
        stderr: `${opts.verbose ? cmdStr + '\n' : ''}${r.stderr}`,
        exitCode: r.exitCode,
      };
    };

    const aggregate = (runs: { stdout: string; stderr: string; exitCode: number }[]) => {
      let exitCode = 0;
      for (const r of runs) {
        if (r.exitCode === 255) exitCode = 124;
        else if (r.exitCode !== 0 && exitCode !== 124) exitCode = 123;
      }
      return {
        stdout: runs.map((r) => r.stdout).join(''),
        stderr: [...warnings, ...runs.map((r) => r.stderr).filter(Boolean)].join('\n'),
        exitCode,
      };
    };

    const replaceInArgv = (argv: string[], item: string): string[] => {
      const rep = opts.replace as string;
      let found = false;
      const replaced = argv.map((a) => {
        if (a.includes(rep)) { found = true; return a.split(rep).join(item); }
        return a;
      });
      return found ? replaced : [...argv, item];
    };

    // Modo -I: una invocación por línea/ítem, con reemplazo. (-L ya quedó
    // excluido por setReplace/setMaxLines: nunca coexisten.)
    if (opts.replace !== undefined) {
      if (items.length === 0) return { stdout: '', stderr: warnings.join('\n'), exitCode: 0 };
      const limit = opts.maxLines !== undefined && opts.maxLines > 0 ? opts.maxLines : 1;
      const runs = [];
      if (lineGroups && opts.nullDelim === false && opts.delim === null) {
        for (let gi = 0; gi < lineGroups.length; gi += limit) {
          const groupItems = lineGroups.slice(gi, gi + limit).flat();
          let argv = replaceInArgv(baseArgv, groupItems[0] ?? '');
          if (groupItems.length > 1) argv = [...argv, ...groupItems.slice(1)];
          runs.push(runOne(argv));
        }
      } else {
        for (const item of items) runs.push(runOne(replaceInArgv(baseArgv, item)));
      }
      return aggregate(runs);
    }

    if (items.length === 0) {
      if (opts.noRunIfEmpty) return { stdout: '', stderr: warnings.join('\n'), exitCode: 0 };
      const r = runOne(baseArgv);
      return { ...r, stderr: [...warnings, r.stderr].filter(Boolean).join('\n') };
    }

    // Troceo por -n / -L / -s.
    const chunks: string[][] = [];
    if (lineGroups && opts.maxLines !== undefined && opts.maxLines > 0) {
      for (let gi = 0; gi < lineGroups.length; gi += opts.maxLines) {
        chunks.push(lineGroups.slice(gi, gi + opts.maxLines).flat());
      }
    } else if (opts.maxArgs !== undefined && opts.maxArgs > 0) {
      for (let k = 0; k < items.length; k += opts.maxArgs) chunks.push(items.slice(k, k + opts.maxArgs));
    } else if (opts.maxChars !== undefined && opts.maxChars > 0) {
      let current: string[] = [];
      let currentLen = buildCommand(baseArgv).length;
      for (const item of items) {
        const add = quoteArg(item).length + 1;
        if (current.length > 0 && currentLen + add > opts.maxChars) {
          chunks.push(current);
          current = [];
          currentLen = buildCommand(baseArgv).length;
        }
        current.push(item);
        currentLen += add;
      }
      if (current.length > 0) chunks.push(current);
    } else {
      chunks.push(items);
    }

    return aggregate(chunks.map((chunk) => runOne([...baseArgv, ...chunk])));
  },
};
