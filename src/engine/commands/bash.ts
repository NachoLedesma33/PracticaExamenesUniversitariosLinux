import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';
import { runScriptText } from '../script/interpreter';
import { defaultVars } from '../expansion';
import { canRead } from '../access';
import { pathErrorKind, PATH_ERROR_MESSAGES } from '../path-error';

function persistVars(vars: Record<string, string>, options?: string[]): void {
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

function shellHandler(name: string, persist: boolean): CommandHandler {
  return {
    name,
    execute: (args, flags, stdin) => {
      const store = useTerminalStore.getState();
      const inputQueue = stdin ? stdin.split('\n') : [];
      if (inputQueue.length > 0 && inputQueue[inputQueue.length - 1] === '') inputQueue.pop();

      if (flags.includes('-c')) {
        if (args[0] === undefined) {
          return { stdout: '', stderr: `${name}: -c: falta el comando a ejecutar`, exitCode: 2 };
        }
        const r = runScriptText(args[0] ?? '', { scriptName: name, args: args.slice(1), inputQueue });
        if (persist) persistVars(r.vars, r.options);
        return { stdout: r.stdout, stderr: r.stderr, exitCode: r.exitCode };
      }

      const fileArg = args[0];
      if (!fileArg) {
        return {
          stdout: '',
          stderr: `${name}: falta el archivo del script (uso: ${name} <archivo> [args])`,
          exitCode: 1,
        };
      }
      // F7: misma validación que en exec directo (existencia/tipo/lectura),
      // necesaria cuando el script va en un pipeline y no pasa por tryRunAsScript.
      const resolved = resolvePath(store.cwd, fileArg);
      const node = store.getNodeResolved(resolved);
      if (!node) {
        const kind = pathErrorKind(store, resolved, fileArg) ?? 'ENOENT';
        return {
          stdout: '',
          stderr: `${name}: ${fileArg}: ${PATH_ERROR_MESSAGES[kind]}`,
          exitCode: kind === 'ENOTDIR' ? 126 : 127,
        };
      }
      if (node.type === 'd') {
        return { stdout: '', stderr: `${name}: ${fileArg}: Es un directorio`, exitCode: 126 };
      }
      if (node.type === '-' && !canRead(node.permissions)) {
        return { stdout: '', stderr: `${name}: ${fileArg}: Permission denied`, exitCode: 126 };
      }
      const content = store.readFile(resolved);
      if (content === null) {
        return {
          stdout: '',
          stderr: `${name}: ${fileArg}: No existe el archivo o el directorio`,
          exitCode: 127,
        };
      }
      const r = runScriptText(content, { scriptName: fileArg, args: args.slice(1), inputQueue });
      if (persist) persistVars(r.vars, r.options);
      return { stdout: r.stdout, stderr: r.stderr, exitCode: r.exitCode };
    },
  };
}

/** `bash script [args]` / `bash -c 'cmd'` — subshell: las variables no persisten. */
export const bash = shellHandler('bash', false);
/** `sh script [args]` — igual que bash para este simulador. */
export const sh = shellHandler('sh', false);
/** `source script` — corre en la shell actual: las variables persisten. */
export const source = shellHandler('source', true);
/** `. script` — alias clásico de source. */
export const dot = shellHandler('.', true);
