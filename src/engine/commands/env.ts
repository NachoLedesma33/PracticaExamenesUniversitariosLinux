import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { defaultVars } from '../expansion';
import { executeCommand } from '../executor';

const ASSIGN_RE = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/s;

/**
 * `env [VAR=valor]... [programa [args]]`: sin programa imprime el entorno
 * (defaults + variables de la sesión, incl. las exportadas con `export`);
 * con programa lo ejecuta con las asignaciones aplicadas solo para él.
 * `-i` arranca con el entorno vacío.
 */
export const env: CommandHandler = {
  name: 'env',
  execute: (args, flags = [], stdin) => {
    const store = useTerminalStore.getState();
    const ignoreEnv = flags.includes('-i') || flags.includes('--ignore-environment');
    const rest = [...args];
    const assigns: Record<string, string> = {};
    while (rest.length > 0) {
      const m = rest[0].match(ASSIGN_RE);
      if (!m) break;
      assigns[m[1]] = m[2];
      rest.shift();
    }

    if (rest.length === 0) {
      const vars = ignoreEnv ? { ...assigns } : { ...defaultVars(), ...assigns };
      const stdout = Object.entries(vars).map(([k, v]) => `${k}=${v}`).join('\n');
      return { stdout: stdout + '\n', stderr: '', exitCode: 0 };
    }

    // Con programa: aplicar asignaciones temporalmente y delegar.
    const prevVars = { ...(store.shellVars ?? {}) };
    const prev: Record<string, string | undefined> = {};
    for (const k of Object.keys(assigns)) prev[k] = prevVars[k];
    store.updateSession?.({ shellVars: { ...prevVars, ...assigns } });
    try {
      const result = executeCommand(rest.join(' '), { stdin });
      if (result.exitCode === 127 && result.stderr === `${rest[0]}: comando no encontrado`) {
        return { stdout: result.stdout, stderr: `env: '${rest[0]}': No existe el archivo o el directorio`, exitCode: 127 };
      }
      return result;
    } finally {
      const st = useTerminalStore.getState();
      const vars = { ...(st.shellVars ?? {}) };
      for (const [k, v] of Object.entries(prev)) {
        if (v === undefined) delete vars[k];
        else vars[k] = v;
      }
      st.updateSession?.({ shellVars: vars });
    }
  },
};
