import type { CommandOutput } from '../types';
import { parsePipeline, type ParsedCommand } from './parser';
import { commandRegistry } from './commands';
import { useTerminalStore } from '../store/useTerminalStore';
import { resolvePath, basename, dirname } from '../utils';
import { accessCtx } from './access';
import { canWritePerms } from '../utils/permissions';
import { expandText, defaultVars, expandGlobs, confirmQueue } from './expansion';
import { runScriptText } from './script/interpreter';
import { unknownFlagError } from './flag-policy';

export interface ExecuteOptions {
  inputQueue?: string[];
  _depth?: number;
  /** salta expansión de variables y detección de script (usado por el intérprete) */
  skipStringExpansion?: boolean;
  /** stdin inicial para el pipeline (usado por subshells `(...) | cmd` del intérprete) */
  stdin?: string;
}

type SegmentOp = '&&' | '||' | ';' | null;

function splitSmart(input: string): { cmd: string; op: SegmentOp }[] {
  const result: { cmd: string; op: SegmentOp }[] = [];
  let current = '';
  let inQuote: string | null = null;
  let depth = 0;
  let pendingOp: SegmentOp = null;

  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (inQuote) {
      current += c;
      if (c === inQuote) inQuote = null;
      continue;
    }
    if (c === '"' || c === "'") {
      current += c;
      inQuote = c;
      continue;
    }
    if (c === '(') { depth++; current += c; continue; }
    if (c === ')') { depth = Math.max(0, depth - 1); current += c; continue; }
    if (depth === 0 && c === '&' && input[i + 1] === '&') {
      result.push({ cmd: current.trim(), op: pendingOp });
      current = '';
      pendingOp = '&&';
      i++;
      continue;
    }
    if (depth === 0 && c === '|' && input[i + 1] === '|') {
      result.push({ cmd: current.trim(), op: pendingOp });
      current = '';
      pendingOp = '||';
      i++;
      continue;
    }
    if (depth === 0 && c === ';') {
      result.push({ cmd: current.trim(), op: pendingOp });
      current = '';
      pendingOp = ';';
      continue;
    }
    current += c;
  }
  const last = current.trim();
  if (last) result.push({ cmd: last, op: pendingOp });
  return result.filter((p) => p.cmd.length > 0);
}

function splitWordsSimple(s: string): string[] {
  const out: string[] = [];
  let cur = '';
  let hasToken = false;
  let quote: string | null = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quote) {
      if (c === quote) quote = null;
      else cur += c;
    } else if (c === '"' || c === "'") {
      quote = c;
      hasToken = true;
    } else if (/\s/.test(c)) {
      if (hasToken) { out.push(cur); cur = ''; hasToken = false; }
    } else {
      cur += c;
      hasToken = true;
    }
  }
  if (hasToken) out.push(cur);
  return out;
}

export interface ScriptFileRef {
  scriptPathArg: string;
  resolved: string;
  content: string | null;
  viaShell: boolean;
  args: string[];
}

/** Parsea `./script`, `bash|sh|source|. script`, `bash -x script`, `bash -c 'cmd'` (una línea, sin operadores). */
export function parseScriptFileCommand(cmdInput: string): ScriptFileRef | null {
  const store = useTerminalStore.getState();
  const trimmed = cmdInput.trim();
  if (!trimmed || trimmed.includes('\n')) return null;
  const parts = splitWordsSimple(trimmed);
  if (parts.length === 0) return null;
  // Operadores de pipeline/redirect: los maneja el executor normal (handlers bash/sh).
  const SHELL_OPS = ['|', '||', '&&', '>', '>>', '<', ';', '&', '2>', '2>>'];
  if (parts.some((p) => SHELL_OPS.includes(p))) return null;

  const first = parts[0];
  let scriptPathArg: string;
  let args: string[];
  let viaShell = false;

  if (first === 'bash' || first === 'sh' || first === 'source' || first === '.') {
    viaShell = true;
    let i = 1;
    while (i < parts.length && parts[i].startsWith('-') && parts[i].length > 1) {
      if (parts[i] === '-c') {
        // bash -c 'comando': texto inline, sin archivo.
        return {
          scriptPathArg: first,
          resolved: '',
          content: parts[i + 1] ?? '',
          viaShell: true,
          args: parts.slice(i + 2),
        };
      }
      i++; // -e, -x, -u, --, combinadas...
    }
    if (i >= parts.length) return null;
    scriptPathArg = parts[i];
    args = parts.slice(i + 1);
  } else if (
    first.startsWith('./') || first.startsWith('../') || first.startsWith('/') || first.endsWith('.sh')
  ) {
    scriptPathArg = first;
    args = parts.slice(1);
  } else {
    return null;
  }

  const resolved = resolvePath(store.cwd, scriptPathArg);
  return {
    scriptPathArg,
    resolved,
    content: store.readFile(resolved),
    viaShell,
    args,
  };
}

/** Archivo de script existente para un comando como `./s.sh` o `bash s.sh`. */
export function getScriptFileForCommand(input: string): ScriptFileRef | null {
  const ref = parseScriptFileCommand(input);
  return ref && ref.content !== null ? ref : null;
}

/** Error de ejecución directa (./script sin +x, shebang inválido) o null si puede correr. */
export function directExecutionError(ref: ScriptFileRef): CommandOutput | null {
  if (ref.viaShell || ref.content === null) return null;
  const store = useTerminalStore.getState();
  const node = store.getNodeResolved?.(ref.resolved) ?? store.getNode(ref.resolved);
  const mode = node?.permissions?.mode;
  const hasExec =
    typeof mode === 'number' ? (mode & 0o111) !== 0 : typeof mode === 'string' ? mode.includes('x') : false;
  if (node?.type === '-' && !hasExec) {
    return { stdout: '', stderr: `bash: ${ref.scriptPathArg}: Permiso denegado`, exitCode: 126 };
  }
  const firstLine = ref.content.split('\n')[0] ?? '';
  if (firstLine.startsWith('#!')) {
    const tokens = firstLine.slice(2).trim().split(/\s+/).filter(Boolean);
    const interpToken = tokens[0] ?? '';
    const interpCmd = interpToken.endsWith('/env') ? (tokens[1] ?? '') : interpToken;
    const cmdBase = interpCmd.split('/').filter(Boolean).pop() ?? '';
    if (cmdBase !== 'bash' && cmdBase !== 'sh') {
      return {
        stdout: '',
        stderr: `bash: ${ref.scriptPathArg}: ${interpToken}: intérprete no encontrado`,
        exitCode: 127,
      };
    }
  }
  return null;
}

function tryRunAsScript(cmdInput: string, opts: ExecuteOptions): CommandOutput | null {
  const inputQueue = [...(opts.inputQueue ?? [])];
  const startsWithKeyword = /^(if|for|while|until|case|select)\b/.test(cmdInput.trimStart());
  const isMultiline = /\n/.test(cmdInput) || cmdInput.startsWith('#!') || startsWithKeyword;
  if (isMultiline) {
    const r = runScriptText(cmdInput, { scriptName: 'bash', args: [], inputQueue });
    persistScriptVars(r.vars);
    return { stdout: r.stdout, stderr: r.stderr, exitCode: r.exitCode };
  }
  const ref = parseScriptFileCommand(cmdInput);
  if (!ref) return null;
  if (ref.content === null) {
    return {
      stdout: '',
      stderr: `bash: ${ref.scriptPathArg}: No existe el archivo o directorio`,
      exitCode: 127,
    };
  }
  // Ejecución directa (./script): requiere permiso +x y shebang válido.
  const directErr = directExecutionError(ref);
  if (directErr) return directErr;
  const r = runScriptText(ref.content, { scriptName: ref.scriptPathArg, args: ref.args, inputQueue });
  persistScriptVars(r.vars);
  return { stdout: r.stdout, stderr: r.stderr, exitCode: r.exitCode };
}

export function persistScriptVars(vars: Record<string, string>): void {
  const store = useTerminalStore.getState();
  const defaults = defaultVars();
  const changed: Record<string, string> = {};
  for (const [k, v] of Object.entries(vars)) {
    if (defaults[k] !== v) changed[k] = v;
  }
  if (Object.keys(changed).length > 0 && store.updateSession) {
    store.updateSession({ shellVars: { ...(store.shellVars ?? {}), ...changed } });
  }
}

function confirmPromptsFor(cmd: ParsedCommand): string[] | null {
  if (!['rm', 'cp', 'mv'].includes(cmd.name)) return null;
  if (!cmd.flags.includes('-i')) return null;
  const store = useTerminalStore.getState();
  if (cmd.name === 'rm') {
    // -f anula -i (igual que GNU): nunca hay prompt.
    if (cmd.flags.includes('-f') || cmd.flags.includes('--force')) return null;
    // Validar ANTES de preguntar (como GNU rm): solo se pide confirmación por
    // operandos que existen y son eliminables. Los inexistentes/directorios
    // sin -r dan error inmediato en el handler, sin prompt.
    const recursive = cmd.flags.includes('-r') || cmd.flags.includes('-R') || cmd.flags.includes('--recursive');
    const dirOk = recursive || cmd.flags.includes('-d');
    return cmd.args
      .filter((a) => {
        const node = store.getNode(resolvePath(store.cwd, a));
        if (!node) return false;
        if (node.type === 'd' && !dirOk) return false;
        return true;
      })
      .map((a) => `rm: eliminar '${a}'? `);
  }
  const destArg = cmd.args[cmd.args.length - 1];
  if (!destArg || cmd.args.length < 2) return null;
  const destResolved = resolvePath(store.cwd, destArg);
  const destNode = store.getNode(destResolved);
  const sources = cmd.args.slice(0, -1);
  const prompts: string[] = [];
  for (const src of sources) {
    const target = destNode?.type === 'd' ? destResolved + '/' + basename(src) : destResolved;
    if (store.nodeExists(target)) {
      prompts.push(`${cmd.name}: sobrescribir '${basename(target)}'? `);
    }
  }
  return prompts.length > 0 ? prompts : [];
}

export function executeCommand(input: string, opts: ExecuteOptions = {}): CommandOutput {
  let cmdInput = input.trim();
  // sudo eleva el usuario efectivo a root SOLO durante este comando
  // (antes solo se descartaba el token y los permisos seguían siendo del usuario).
  let elevated = false;
  while (/^sudo\s+/i.test(cmdInput)) {
    cmdInput = cmdInput.replace(/^sudo\s+/i, '').trim();
    elevated = true;
  }
  const prevUser = useTerminalStore.getState().user;
  if (elevated && prevUser !== 'root') {
    useTerminalStore.getState().setUser('root');
    try {
      return executeCommandBody(cmdInput, opts);
    } finally {
      useTerminalStore.getState().setUser(prevUser);
    }
  }
  return executeCommandBody(cmdInput, opts);
}

function executeCommandBody(cmdInput: string, opts: ExecuteOptions): CommandOutput {
  const depth = opts._depth ?? 0;
  if (!cmdInput) {
    return { stdout: '', stderr: '', exitCode: 0 };
  }

  const store = useTerminalStore.getState();

  // Respuesta a un prompt -i pendiente (rm/cp/mv interactivo)
  if (depth === 0 && store.pendingConfirm && !/\s/.test(cmdInput) && /^(s|y|n|sí|si|no|yes)(\.)?$/i.test(cmdInput)) {
    const confirmation = store.pendingConfirm as { command: string; prompts: string[]; elevated?: boolean };
    const yes = /^(s|y|sí|si|yes)/i.test(cmdInput);
    for (let i = 0; i < confirmation.prompts.length; i++) confirmQueue.push(yes ? 's' : 'n');
    store.updateSession?.({ pendingConfirm: null });
    const result = executeCommand(
      confirmation.elevated ? `sudo ${confirmation.command}` : confirmation.command,
      { ...opts, _depth: depth + 1 });
    // Descartar respuestas sobrantes (operandos que dieron error antes de
    // consumir su turno) para que no contaminen comandos -i posteriores.
    confirmQueue.length = 0;
    return result;
  }

  // Cualquier otro comando reemplaza a la confirmación pendiente (queda cancelada).
  if (depth === 0 && store.pendingConfirm) {
    store.updateSession?.({ pendingConfirm: null });
  }

  if (depth < 8 && !opts.skipStringExpansion) {
    const asScript = tryRunAsScript(cmdInput, opts);
    if (asScript) {
      store.setLastExitCode?.(asScript.exitCode);
      return asScript;
    }
  }

  let expanded = cmdInput;
  if (depth < 8 && !opts.skipStringExpansion) {
    const ctx = {
      vars: defaultVars(),
      args: [] as string[],
      scriptName: 'bash',
      lastExitCode: store.lastExitCode ?? 0,
    };
    expanded = expandText(cmdInput, ctx, (inner) => {
      if (depth >= 5) return '';
      const r = executeCommand(inner, { _depth: depth + 1 });
      return r.stdout + (r.stderr && r.exitCode !== 0 ? r.stderr : '');
    }, true);
    // persistir vars asignadas por ${x:=...}
    const extra: Record<string, string> = {};
    for (const [k, v] of Object.entries(ctx.vars)) {
      if (!(k in (store.shellVars ?? {})) || store.shellVars[k] !== v) extra[k] = v;
    }
    if (Object.keys(extra).length > 0 && typeof store.updateSession === 'function') {
      store.updateSession({ shellVars: { ...(store.shellVars ?? {}), ...extra } });
    }
  }

  const parts = splitSmart(expanded);
  if (parts.length === 0) {
    return { stdout: '', stderr: '', exitCode: 0 };
  }

  let lastResult: CommandOutput = { stdout: '', stderr: '', exitCode: 0 };
  let pendingStdin = opts.stdin;

  for (const { cmd, op } of parts) {
    if (op === '&&' && lastResult.exitCode !== 0) break;
    if (op === '||' && lastResult.exitCode === 0) continue;

    let segment = cmd;
    let background = false;
    if (/(^|\s)&$/.test(segment)) {
      background = true;
      segment = segment.replace(/\s*&$/, '').trim();
    }
    if (!segment) continue;

    const pipeline = parsePipeline(segment).map((c) => {
      if (c.name === 'find' || c.name === 'crontab') return c;
      return { ...c, args: expandGlobs(c.args, c.argQuoted) };
    });
    if (pipeline.length === 0) continue;

    const result = executePipeline(pipeline, segment, pendingStdin);
    pendingStdin = undefined;
    if (background && result.exitCode === 0) {
      lastResult = { ...result, stdout: `[1]+ ${segment} &\n` + result.stdout };
    } else {
      lastResult = result;
    }
  }

  store.setLastExitCode?.(lastResult.exitCode);
  return lastResult;
}

function executePipeline(pipeline: ParsedCommand[], segmentRaw: string, initialStdin?: string): CommandOutput {
  if (pipeline.length === 0) {
    return { stdout: '', stderr: '', exitCode: 0 };
  }

  let currentInput: string | undefined = initialStdin;
  let lastResult: CommandOutput = { stdout: '', stderr: '', exitCode: 0 };

  for (let i = 0; i < pipeline.length; i++) {
    const cmd = pipeline[i];
    const handler = commandRegistry[cmd.name];
    if (!handler) {
      return {
        stdout: '',
        stderr: `${cmd.name}: comando no encontrado`,
        exitCode: 127,
      };
    }

    // F4: flag no declarada para este comando -> error honesto, sin ejecutar.
    const flagError = unknownFlagError(cmd.name, cmd.flags);
    if (flagError) return flagError;

    // Confirmación interactiva -i
    const prompts = confirmPromptsFor(cmd);
    if (prompts && prompts.length > 0 && confirmQueue.length === 0) {
      const store = useTerminalStore.getState();
      store.updateSession?.({ pendingConfirm: { command: segmentRaw, prompts, elevated: store.user === 'root' } });
      // Sin stdout: el prompt lo muestra la línea de entrada (TerminalInput).
      // Imprimirlo acá lo duplicaba (scrollback + label de input).
      return { stdout: '', stderr: '', exitCode: 0 };
    }

    if (cmd.inputRedirect !== undefined && currentInput === undefined) {
      const store = useTerminalStore.getState();
      const content = store.readFile(resolvePath(store.cwd, cmd.inputRedirect));
      if (content === null) {
        return { stdout: '', stderr: `${cmd.inputRedirect}: No existe el archivo o el directorio`, exitCode: 1 };
      }
      currentInput = content;
    }

    let result: CommandOutput;
    try {
      result = handler.execute(cmd.args, cmd.flags, currentInput);
    } catch (err) {
      return {
        stdout: '',
        stderr: `${cmd.name}: error interno: ${err}`,
        exitCode: 1,
      };
    }

    result = applyStderrRedirect(cmd, result);

    if (result.exitCode !== 0) {
      return result;
    }

    result = applyRedirect(cmd, result);
    lastResult = result;

    const isLast = i === pipeline.length - 1;
    if (isLast) return result;
    currentInput = result.stdout;
  }

  return lastResult;
}

function targetBlockedForWrite(
  targetPath: string,
  type: '>' | '>>',
): string | null {
  const store = useTerminalStore.getState();
  const node = store.getNode(targetPath);
  if (!node) return null;
  if (node.attributes?.includes('i')) return `${targetPath}: Permiso denegado (archivo inmutable)`;
  if (type === '>' && node.attributes?.includes('a')) return `${targetPath}: Permiso denegado (solo append)`;
  return null;
}

function applyRedirect(cmd: ParsedCommand, result: CommandOutput): CommandOutput {
  if (!cmd.redirect || result.exitCode !== 0) return result;

  const store = useTerminalStore.getState();
  const resolved = resolvePath(store.cwd, cmd.redirect.target);
  const target = store.getNode(resolved);
  const ctx = accessCtx();

  const blocked = targetBlockedForWrite(resolved, cmd.redirect.type);
  if (blocked) {
    return { ...result, stdout: '', stderr: blocked, exitCode: 1 };
  }

  if (target) {
    if (!canWritePerms(target.permissions, ctx)) {
      return { ...result, stdout: '', stderr: `${cmd.redirect.target}: Permission denied`, exitCode: 1 };
    }
  } else {
    const parent = store.getNode(dirname(resolved));
    if (!parent) {
      return { ...result, stdout: '', stderr: `${cmd.redirect.target}: No such file or directory`, exitCode: 1 };
    }
    if (!canWritePerms(parent.permissions, ctx)) {
      return { ...result, stdout: '', stderr: `${cmd.redirect.target}: Permission denied`, exitCode: 1 };
    }
  }

  const ok = cmd.redirect.type === '>>'
    ? store.createFile(resolved, (store.readFile(resolved) || '') + result.stdout)
    : store.createFile(resolved, result.stdout);

  if (!ok) {
    return { ...result, stdout: '', stderr: `${cmd.redirect.target}: No such file or directory`, exitCode: 1 };
  }

  return { ...result, stdout: '' };
}

function applyStderrRedirect(cmd: ParsedCommand, result: CommandOutput): CommandOutput {
  if (!cmd.stderrRedirect) return result;
  if (cmd.stderrRedirect === 'merge') {
    return { ...result, stdout: result.stdout + result.stderr, stderr: '' };
  }
  const store = useTerminalStore.getState();
  const resolved = resolvePath(store.cwd, cmd.stderrRedirect.target);
  const text = result.stderr ?? '';
  const ok = cmd.stderrRedirect.type === '>>'
    ? store.createFile(resolved, (store.readFile(resolved) || '') + text)
    : store.createFile(resolved, text);
  if (!ok) return result;
  return { ...result, stderr: '' };
}

export { splitSmart as splitSmartForTest };
