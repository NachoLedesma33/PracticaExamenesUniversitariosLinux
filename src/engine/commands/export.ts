import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { defaultVars } from '../expansion';

const NAME_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

/**
 * `export [-p] [NOMBRE[=valor]...]`: sin args lista el entorno
 * (`declare -x`); con `NOMBRE=valor` asigna y marca para el entorno;
 * `NOMBRE` solo marca (crea vacía si no existía); `-n` desmarca.
 */
export const exportCmd: CommandHandler = {
  name: 'export',
  execute: (args, flags = []) => {
    const store = useTerminalStore.getState();

    if (args.length === 0 || flags.includes('-p') || flags.includes('--print')) {
      const vars = defaultVars();
      const lines = Object.keys(vars).sort().map((k) => `declare -x ${k}="${vars[k]}"`);
      return { stdout: lines.join('\n') + '\n', stderr: '', exitCode: 0 };
    }

    const unexport = flags.includes('-n');
    const updates: Record<string, string> = {};
    const deletes: string[] = [];
    const errors: string[] = [];

    for (const arg of args) {
      if (arg.startsWith('-')) continue; // flags ya separadas por el parser
      const eq = arg.indexOf('=');
      const name = eq >= 0 ? arg.slice(0, eq) : arg;
      const value = eq >= 0 ? arg.slice(eq + 1) : undefined;
      if (!NAME_RE.test(name)) {
        errors.push(`export: '${arg}': no es un identificador válido`);
        continue;
      }
      if (unexport) {
        deletes.push(name);
      } else if (value !== undefined) {
        updates[name] = value;
      } else if (!(name in (store.shellVars ?? {})) && !(name in defaultVars())) {
        updates[name] = '';
      }
    }

    if (Object.keys(updates).length > 0 || deletes.length > 0) {
      const vars = { ...(store.shellVars ?? {}) };
      for (const d of deletes) delete vars[d];
      Object.assign(vars, updates);
      store.updateSession?.({ shellVars: vars });
    }

    return {
      stdout: '',
      stderr: errors.join('\n'),
      exitCode: errors.length > 0 ? 1 : 0,
    };
  },
};
