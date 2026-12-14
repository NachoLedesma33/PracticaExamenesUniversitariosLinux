import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';
import { runScriptText } from '../script/interpreter';
import { defaultVars } from '../expansion';

function persistVars(vars: Record<string, string>): void {
  const store = useTerminalStore.getState() as any;
  const defaults = defaultVars();
  const changed: Record<string, string> = {};
  for (const [k, v] of Object.entries(vars)) {
    if (defaults[k] !== v) changed[k] = v;
  }
  if (Object.keys(changed).length > 0 && store.updateSession) {
    store.updateSession({ shellVars: { ...(store.shellVars ?? {}), ...changed } });
  }
}

function shellHandler(name: string, persist: boolean): CommandHandler {
  return {
    name,
    execute: (args, flags, stdin) => {
      const store = useTerminalStore.getState() as any;
      const inputQueue = stdin ? stdin.split('\n') : [];
      if (inputQueue.length > 0 && inputQueue[inputQueue.length - 1] === '') inputQueue.pop();

      if (flags.includes('-c')) {
        const r = runScriptText(args[0] ?? '', { scriptName: name, args: args.slice(1), inputQueue });
        if (persist) persistVars(r.vars);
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
      const content = store.readFile(resolvePath(store.cwd, fileArg));
      if (content === null) {
        return {
          stdout: '',
          stderr: `${name}: ${fileArg}: No existe el archivo o el directorio`,
          exitCode: 127,
        };
      }
      const r = runScriptText(content, { scriptName: fileArg, args: args.slice(1), inputQueue });
      if (persist) persistVars(r.vars);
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
