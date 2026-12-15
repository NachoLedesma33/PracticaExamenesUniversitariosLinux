import type { CommandOutput } from '../types';
import { parsePipeline, type ParsedCommand } from './parser';
import { commandRegistry } from './commands';
import { useTerminalStore } from '../store/useTerminalStore';
import { resolvePath, basename, dirname } from '../utils';
import { accessCtx, canExecute, canRead } from './access';
import { canWritePerms } from '../utils/permissions';
import { pathErrorKind, PATH_ERROR_MESSAGES } from './path-error';
import { expandText, defaultVars, expandGlobs, confirmQueue } from './expansion';
import { runScriptText } from './script/interpreter';
import { unknownFlagError } from './flag-policy';

export interface ExecuteOptions {
  inputQueue?: string[];
  _depth?: number;
  /**
   * La salida va a la terminal interactiva: habilita `--color=auto`
   * en ls/grep/diff. Solo lo pasa TerminalInput; scripts, validación
   * y tests quedan en texto plano.
   */
  color?: boolean;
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

const ASSIGN_TOKEN_RE = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/s;

/** Asignaciones puras (`X=1 Y="a b"`): devuelve el mapa o null si hay otro token. */
function parsePureAssignments(segment: string): Record<string, string> | null {
  const tokens = splitWordsSimple(segment);
  if (tokens.length === 0) return null;
  const out: Record<string, string> = {};
  for (const t of tokens) {
    const m = t.match(ASSIGN_TOKEN_RE);
    if (!m) return null;
    out[m[1]] = m[2];
  }
  return out;
}

/** Revierte asignaciones temporales de prefijo (valores previos o ausencia). */
function restoreTempAssigns(prev: Record<string, string | undefined> | null): void {
  if (!prev) return;
  const st = useTerminalStore.getState();
  const vars = { ...(st.shellVars ?? {}) };
  for (const [k, v] of Object.entries(prev)) {
    if (v === undefined) delete vars[k];
    else vars[k] = v;
  }
  st.updateSession?.({ shellVars: vars });
}

/** Prefijo de asignaciones (`X=1 cmd ...`, valores entrecomillados ok): mapa + resto. */
function stripAssignmentPrefix(segment: string): { assigns: Record<string, string>; rest: string } | null {
  let rest = segment.trim();
  const assigns: Record<string, string> = {};
  let matched = false;
  for (;;) {
    const m = rest.match(/^([A-Za-z_][A-Za-z0-9_]*)=("[^"]*"|'[^']*'|[^\s]*)(?:\s+|$)/);
    if (!m) break;
    let v = m[2];
    if (v.length >= 2 && ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))) {
      v = v.slice(1, -1);
    }
    assigns[m[1]] = v;
    rest = rest.slice(m[0].length).trim();
    matched = true;
    if (!rest) break;
  }
  return matched ? { assigns, rest } : null;
}

export interface ScriptFileRef {
  scriptPathArg: string;
  resolved: string;
  content: string | null;
  viaShell: boolean;
  args: string[];
  /** Nombre a usar como prefijo en errores (bash/sh/source/./bash para directo). */
  shellName?: string;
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
  // Una asignación (`X=$HOME/docs`) no es un script aunque el valor tenga `/`.
  if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(first)) return null;
  let scriptPathArg: string;
  let args: string[];
  let viaShell = false;

  if (first === 'bash' || first === 'sh' || first === 'source' || first === '.') {
    viaShell = true;
    let i = 1;
    while (i < parts.length && parts[i].startsWith('-') && parts[i].length > 1) {
      if (parts[i] === '-c') {
        // Sin argumento: lo maneja el handler (error honesto), no correr vacío.
        if (parts[i + 1] === undefined) return null;
        // bash -c 'comando': texto inline, sin archivo.
        return {
          scriptPathArg: first,
          resolved: '',
          content: parts[i + 1] ?? '',
          viaShell: true,
          args: parts.slice(i + 2),
          shellName: first,
        };
      }
      i++; // -e, -x, -u, --, combinadas...
    }
    if (i >= parts.length) return null;
    scriptPathArg = parts[i];
    args = parts.slice(i + 1);
  } else if (first.includes('/') || first.endsWith('.sh')) {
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
    shellName: viaShell ? first : 'bash',
  };
}

/** Archivo de script existente para un comando como `./s.sh` o `bash s.sh`. */
export function getScriptFileForCommand(input: string): ScriptFileRef | null {
  const ref = parseScriptFileCommand(input);
  return ref && ref.content !== null ? ref : null;
}

/** Nombre registrado si el path absoluto apunta a un comando de /bin|/usr/bin|/usr/local/bin. */
function binCommandName(resolved: string): string | null {
  if (!/^\/(bin|usr\/bin|usr\/local\/bin)\//.test(resolved)) return null;
  const base = basename(resolved);
  return commandRegistry[base] ? base : null;
}

/**
 * Validación previa de un script (F7): existencia/tipo/permisos ANTES de correr.
 * - Vía shell (bash/sh/source/.): solo exige lectura (no +x).
 * - Directa (./script): exige +x y lectura (el intérprete lee el archivo).
 * Grupo-aware vía canRead/canExecute; sigue symlinks finales.
 */
export function scriptFileError(ref: ScriptFileRef): CommandOutput | null {
  const shell = ref.shellName ?? 'bash';
  if (!ref.resolved) return null; // bash -c '...' inline: sin archivo que validar
  const store = useTerminalStore.getState();
  const node = store.getNodeResolved?.(ref.resolved) ?? store.getNode(ref.resolved);
  if (!node) {
    const kind = pathErrorKind(store, ref.resolved, ref.scriptPathArg) ?? 'ENOENT';
    return {
      stdout: '',
      stderr: `${shell}: ${ref.scriptPathArg}: ${PATH_ERROR_MESSAGES[kind]}`,
      exitCode: kind === 'ENOTDIR' ? 126 : 127,
    };
  }
  if (node.type === 'd') {
    return { stdout: '', stderr: `${shell}: ${ref.scriptPathArg}: Es un directorio`, exitCode: 126 };
  }
  if (node.type === '-') {
    if (ref.viaShell) {
      if (!canRead(node.permissions)) {
        return { stdout: '', stderr: `${shell}: ${ref.scriptPathArg}: Permission denied`, exitCode: 126 };
      }
    } else if (!canExecute(node.permissions) || !canRead(node.permissions)) {
      return { stdout: '', stderr: `${shell}: ${ref.scriptPathArg}: Permiso denegado`, exitCode: 126 };
    }
  } else if (ref.content === null) {
    return { stdout: '', stderr: `${shell}: ${ref.scriptPathArg}: Permission denied`, exitCode: 126 };
  }
  if (ref.viaShell) return null;
  const firstLine = (ref.content ?? '').split('\n')[0] ?? '';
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

/** Error de ejecución directa (./script sin +x o sin lectura, shebang inválido) o null si puede correr. */
export function directExecutionError(ref: ScriptFileRef): CommandOutput | null {
  if (ref.viaShell) return null;
  return scriptFileError(ref);
}

/**
 * ¿Hay un salto de línea que actúa como separador de comandos (fuera de
 * comillas y sin backslash de continuación)? Un `\n` entrecomillado es
 * literal (`sed '2a\<LF>...\'`, programas awk multilínea): NO es script.
 */
function hasUnquotedNewline(input: string): boolean {
  let inQuote: string | null = null;
  let escaped = false;
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (escaped) { escaped = false; continue; }
    if (c === '\\' && inQuote !== "'") { escaped = true; continue; }
    if (inQuote) { if (c === inQuote) inQuote = null; continue; }
    if (c === "'" || c === '"') { inQuote = c; continue; }
    // Un comentario sin cerrar termina en el próximo \n: ese salto separa.
    if (c === '#' && (i === 0 || /\s/.test(input[i - 1] ?? ''))) return input.includes('\n', i);
    if (c === '\n') return true;
  }
  return false;
}

function tryRunAsScript(cmdInput: string, opts: ExecuteOptions): CommandOutput | null {
  const inputQueue = [...(opts.inputQueue ?? [])];
  const startsWithKeyword = /^(if|for|while|until|case|select)\b/.test(cmdInput.trimStart());
  const isMultiline = hasUnquotedNewline(cmdInput) || cmdInput.startsWith('#!') || startsWithKeyword;
  if (isMultiline) {
    const r = runScriptText(cmdInput, { scriptName: 'bash', args: [], inputQueue });
    persistScriptVars(r.vars);
    return { stdout: r.stdout, stderr: r.stderr, exitCode: r.exitCode };
  }
  const ref = parseScriptFileCommand(cmdInput);
  if (!ref) return null;
  // /bin/ls y similares: despacha el handler registrado (executePipeline), no es un script.
  if (binCommandName(ref.resolved)) return null;
  // F7: validar existencia/tipo/permisos y shebang antes de correr nada.
  const scriptErr = scriptFileError(ref);
  if (scriptErr) return scriptErr;
  if (ref.content === null) {
    return {
      stdout: '',
      stderr: `${ref.shellName ?? 'bash'}: ${ref.scriptPathArg}: No existe el archivo o el directorio`,
      exitCode: 127,
    };
  }
  const r = runScriptText(ref.content, { scriptName: ref.scriptPathArg, args: ref.args, inputQueue });
  // Solo `source`/`.` corren en la shell actual: `bash`/`sh`/`./script` son subshell.
  if (ref.viaShell && (ref.shellName === 'source' || ref.shellName === '.')) persistScriptVars(r.vars, r.options);
  return { stdout: r.stdout, stderr: r.stderr, exitCode: r.exitCode };
}

export function persistScriptVars(vars: Record<string, string>, options?: string[]): void {
  const store = useTerminalStore.getState();
  const defaults = defaultVars();
  const changed: Record<string, string> = {};
  for (const [k, v] of Object.entries(vars)) {
    if (defaults[k] !== v) changed[k] = v;
  }
  const patch: { shellVars?: Record<string, string>; xtrace?: boolean } = {};
  if (Object.keys(changed).length > 0) {
    patch.shellVars = { ...(store.shellVars ?? {}), ...changed };
  }
  if (options) patch.xtrace = options.includes('xtrace');
  if (Object.keys(patch).length > 0 && store.updateSession) {
    store.updateSession(patch);
  }
}

/**
 * Fase 4 — Arranque de la shell viva: la primera vez que se ejecuta un
 * comando en la sesión, se aplica ~/.bashrc del usuario actual (PS1,
 * alias, exports), igual que una terminal real al abrirse.
 */
export function ensureShellInit(): void {
  const store = useTerminalStore.getState();
  if (store.shellInitDone) return;
  store.updateSession?.({ shellInitDone: true });
  const home = store.user === 'root' ? '/root' : `/home/${store.user}`;
  const content = store.readFile(`${home}/.bashrc`);
  if (!content) return;
  const r = runScriptText(content, { scriptName: `${home}/.bashrc`, args: [] });
  persistScriptVars(r.vars, r.options);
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
    // F7: no preguntar por una copia/movimiento que ya se sabe inválido
    // (fuente inexistente; ilegible en cp). El handler da el error sin prompt.
    const srcNode = store.getNodeResolved?.(resolvePath(store.cwd, src)) ?? store.getNode(resolvePath(store.cwd, src));
    if (!srcNode) continue;
    if (cmd.name === 'cp' && srcNode.type === '-' && !canRead(srcNode.permissions)) continue;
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

  // Fase 4: primer comando de la sesión -> aplicar ~/.bashrc (una sola vez).
  ensureShellInit();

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
      lineNo: (store.history?.length ?? 0) + 1,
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

    // Fase 4: traza interactiva (`set -x` en la terminal): anteponer `+ cmd`
    // al stderr. Solo en el nivel superior (scripts trazan en el intérprete).
    const tracePrefix = depth === 0 && !opts.skipStringExpansion && useTerminalStore.getState().xtrace
      ? `+ ${segment}\n`
      : '';

    // Asignaciones de variables: puras (`X=1`) persisten en la shell actual;
    // como prefijo (`X=1 cmd`) aplican solo durante ese comando (como en bash).
    const pureAssigns = parsePureAssignments(segment);
    if (pureAssigns) {
      const st = useTerminalStore.getState();
      st.updateSession?.({ shellVars: { ...(st.shellVars ?? {}), ...pureAssigns } });
      lastResult = { stdout: '', stderr: tracePrefix, exitCode: 0 };
      continue;
    }
    let restoreAssigns: Record<string, string | undefined> | null = null;
    const prefix = stripAssignmentPrefix(segment);
    if (prefix && prefix.rest && !prefix.rest.startsWith('|') && !prefix.rest.startsWith('>')) {
      const st = useTerminalStore.getState();
      const prevVars = st.shellVars ?? {};
      restoreAssigns = {};
      for (const k of Object.keys(prefix.assigns)) restoreAssigns[k] = prevVars[k];
      st.updateSession?.({ shellVars: { ...prevVars, ...prefix.assigns } });
      segment = prefix.rest;
    }

    const pipeline = parsePipeline(segment).map((c) => {
      if (c.name === 'find' || c.name === 'crontab') return c;
      return { ...c, args: expandGlobs(c.args, c.argQuoted) };
    });
    if (pipeline.length === 0) {
      restoreTempAssigns(restoreAssigns);
      continue;
    }

    let result = executePipeline(pipeline, segment, pendingStdin, opts.color === true);
    if (tracePrefix) result = { ...result, stderr: tracePrefix + result.stderr };
    restoreTempAssigns(restoreAssigns);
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

function executePipeline(pipeline: ParsedCommand[], segmentRaw: string, initialStdin?: string, terminalColor = false): CommandOutput {
  if (pipeline.length === 0) {
    return { stdout: '', stderr: '', exitCode: 0 };
  }

  let currentInput: string | undefined = initialStdin;
  let lastResult: CommandOutput = { stdout: '', stderr: '', exitCode: 0 };
  // Fase 4: alias ya expandidos en esta pipeline (evita bucles tipo ls='ls -la').
  const aliasVisited = new Set<string>();

  for (let i = 0; i < pipeline.length; i++) {
    const cmd = pipeline[i];

    // Fase 4: expansión de alias en posición de comando (cada etapa).
    const aliasValue = useTerminalStore.getState().shellAliases?.[cmd.name];
    if (aliasValue !== undefined && !aliasVisited.has(cmd.name)) {
      aliasVisited.add(cmd.name);
      const frags = parsePipeline(aliasValue);
      if (frags.length > 0) {
        const lastIdx = frags.length - 1;
        frags[lastIdx] = {
          ...frags[lastIdx],
          args: [...frags[lastIdx].args, ...cmd.args],
          flags: [...frags[lastIdx].flags, ...cmd.flags],
          redirect: cmd.redirect ?? frags[lastIdx].redirect,
          argQuoted: [
            ...(frags[lastIdx].argQuoted ?? frags[lastIdx].args.map(() => false)),
            ...(cmd.argQuoted ?? cmd.args.map(() => false)),
          ],
        };
        frags[0] = { ...frags[0], inputRedirect: cmd.inputRedirect ?? frags[0].inputRedirect };
        const globbed = frags.map((f) => ({ ...f, args: expandGlobs(f.args, f.argQuoted) }));
        pipeline.splice(i, 1, ...globbed);
        i--;
        continue;
      }
    }
    let effectiveCmd = cmd;
    let handler = commandRegistry[cmd.name];
    let scriptResult: CommandOutput | null = null;

    // F7: nombre con path (`/bin/ls`, `./script`, `scripts/run` en un pipeline):
    // - comandos de /bin|/usr/bin despachan a su handler registrado (exigen +x);
    // - cualquier otro path se valida como script antes de correrlo.
    if (!handler && cmd.name.includes('/')) {
      const store = useTerminalStore.getState();
      const resolved = resolvePath(store.cwd, cmd.name);
      const base = binCommandName(resolved);
      const nodeResolved = store.getNodeResolved?.(resolved) ?? store.getNode(resolved);
      if (base && nodeResolved) {
        if (nodeResolved.type === 'd') {
          return { stdout: '', stderr: `${cmd.name}: Es un directorio`, exitCode: 126 };
        }
        if (nodeResolved.type === '-' && !canExecute(nodeResolved.permissions)) {
          return { stdout: '', stderr: `${cmd.name}: Permission denied`, exitCode: 126 };
        }
        effectiveCmd = { ...cmd, name: base };
        handler = commandRegistry[base];
      } else {
        const ref: ScriptFileRef = {
          scriptPathArg: cmd.name,
          resolved,
          content: store.readFile(resolved),
          viaShell: false,
          args: cmd.args,
          shellName: 'bash',
        };
        const pathErr = scriptFileError(ref);
        if (pathErr) {
          // Path inexistente sin handler: mensaje honesto de shell (127/126).
          return pathErr;
        }
        if (nodeResolved?.type === '-') {
          const queue = currentInput ? currentInput.split('\n') : [];
          if (queue.length > 0 && queue[queue.length - 1] === '') queue.pop();
          const r = runScriptText(ref.content ?? '', { scriptName: cmd.name, args: cmd.args, inputQueue: queue });
          // Script directo en pipeline: subshell, las variables no persisten.
          scriptResult = { stdout: r.stdout, stderr: r.stderr, exitCode: r.exitCode };
        }
      }
    }

    if (!handler && !scriptResult) {
      return {
        stdout: '',
        stderr: `${cmd.name}: comando no encontrado`,
        exitCode: 127,
      };
    }

    // F4: flag no declarada para este comando -> error honesto, sin ejecutar.
    if (handler) {
      const flagError = unknownFlagError(effectiveCmd.name, cmd.flags);
      if (flagError) return flagError;
    }

    // Confirmación interactiva -i
    const prompts = confirmPromptsFor(effectiveCmd);
    if (prompts && prompts.length > 0 && confirmQueue.length === 0) {
      const store = useTerminalStore.getState();
      store.updateSession?.({ pendingConfirm: { command: segmentRaw, prompts, elevated: store.user === 'root' } });
      // Sin stdout: el prompt lo muestra la línea de entrada (TerminalInput).
      // Imprimirlo acá lo duplicaba (scrollback + label de input).
      return { stdout: '', stderr: '', exitCode: 0 };
    }

    if (cmd.inputRedirect !== undefined && currentInput === undefined) {
      const store = useTerminalStore.getState();
      const resolvedIn = resolvePath(store.cwd, cmd.inputRedirect);
      const inNode = store.getNodeResolved?.(resolvedIn) ?? store.getNode(resolvedIn);
      if (!inNode) {
        const kind = pathErrorKind(store, resolvedIn, cmd.inputRedirect) ?? 'ENOENT';
        return { stdout: '', stderr: `${cmd.inputRedirect}: ${PATH_ERROR_MESSAGES[kind]}`, exitCode: 1 };
      }
      if (inNode.type === 'd') {
        return { stdout: '', stderr: `${cmd.inputRedirect}: Es un directorio`, exitCode: 1 };
      }
      if (inNode.type === '-' && !canRead(inNode.permissions)) {
        return { stdout: '', stderr: `${cmd.inputRedirect}: Permission denied`, exitCode: 1 };
      }
      const content = store.readFile(resolvedIn);
      if (content === null) {
        return { stdout: '', stderr: `${cmd.inputRedirect}: No existe el archivo o el directorio`, exitCode: 1 };
      }
      currentInput = content;
    }

    let result: CommandOutput;
    if (scriptResult) {
      result = scriptResult;
    } else {
      // Color solo si la salida de ESTE segmento termina en la terminal:
      // último del pipeline y sin redirect (como `isatty` de GNU).
      const isLastSeg = i === pipeline.length - 1;
      const segColor = terminalColor && isLastSeg && !cmd.redirect;
      try {
        result = handler!.execute(cmd.args, cmd.flags, currentInput, { color: segColor });
      } catch (err) {
        return {
          stdout: '',
          stderr: `${cmd.name}: error interno: ${err}`,
          exitCode: 1,
        };
      }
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
