import { useTerminalStore } from '../store/useTerminalStore';
import { runScriptText } from './script/interpreter';
import { persistScriptVars } from './executor';

/**
 * Ejecución interactiva paso a paso (como una terminal real): el intérprete
 * pausa en cada `read` sin líneas. Como no hay continuations, cada paso
 * REPITE la corrida desde un snapshot del store con las líneas acumuladas
 * y muestra solo el delta de salida nuevo; los efectos recién quedan
 * confirmados cuando el script termina (o se descartan al cancelar).
 */

const SNAPSHOT_KEYS = [
  'vfs', 'cwd', 'user', 'hostname', 'previousCwd', 'pendingInput',
  'umask', 'shellVars', 'lastExitCode', 'lastSyncAt', 'effectiveGroup',
  'sessions', 'scheduledShutdown', 'mounts', 'formattedDevices', 'printQueue', 'mailboxes',
  'messagesLog', 'mesgEnabled', 'atJobs', 'pendingConfirm', 'servicesEnabled', 'journalLog',
  'shellAliases', 'shellInitDone', 'xtrace', 'bootAt',
] as const;

export function snapshotStore(): Record<string, unknown> {
  const s = useTerminalStore.getState();
  const snap: Record<string, unknown> = {};
  for (const k of SNAPSHOT_KEYS) snap[k] = structuredClone(s[k]);
  return snap;
}

export function restoreStore(snap: Record<string, unknown>): void {
  useTerminalStore.setState(structuredClone(snap) as Record<string, never>);
}

export interface InteractiveSession {
  command: string;
  scriptName: string;
  content: string;
  args: string[];
  inputs: string[];
  snapshot: Record<string, unknown>;
  prevOutput: string;
  started: boolean;
}

export interface InteractiveStepResult {
  /** Salida nueva respecto del paso anterior (para agregar al historial). */
  delta: string;
  output: string;
  paused: boolean;
  pausedPrompt: string;
  finished: boolean;
  exitCode: number;
  /** true en el primer paso (la entrada de historial lleva el comando). */
  first: boolean;
}

export function createInteractiveSession(
  command: string,
  scriptName: string,
  content: string,
  args: string[],
): InteractiveSession {
  return {
    command,
    scriptName,
    content,
    args,
    inputs: [],
    snapshot: snapshotStore(),
    prevOutput: '',
    started: false,
  };
}

function commonPrefixLength(a: string, b: string): number {
  const max = Math.min(a.length, b.length);
  let i = 0;
  while (i < max && a[i] === b[i]) i++;
  return i;
}

/**
 * Corre un paso: repite el script desde el snapshot con `sess.inputs`.
 * Con `finishInput: true` no pausa: los `read` sin líneas ven EOF (Ctrl+D).
 */
export function interactiveStep(
  sess: InteractiveSession,
  opts?: { finishInput?: boolean },
): InteractiveStepResult {
  restoreStore(sess.snapshot);
  const result = runScriptText(sess.content, {
    scriptName: sess.scriptName,
    args: sess.args,
    inputQueue: [...sess.inputs],
    interactive: !opts?.finishInput,
  });
  const output = result.stdout + result.stderr;
  const delta = output.slice(commonPrefixLength(sess.prevOutput, output));
  sess.prevOutput = output;
  const first = !sess.started;
  sess.started = true;
  const finished = !result.paused;
  if (finished) persistScriptVars(result.vars, result.options);
  return {
    delta,
    output,
    paused: !!result.paused,
    pausedPrompt: result.pausedPrompt ?? '',
    finished,
    exitCode: result.exitCode,
    first,
  };
}

/** Cancela la sesión: restaura el snapshot (descarta efectos del script). */
export function interactiveAbort(sess: InteractiveSession): void {
  restoreStore(sess.snapshot);
}
