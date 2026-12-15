import type { CommandHandler } from '../../types';
import { defaultVars } from '../expansion';
import { useTerminalStore } from '../../store/useTerminalStore';

/**
 * `set` sin opciones: lista todas las variables de la shell (defaults + sesión), ordenadas.
 * Fase 4: `set -x` / `set +x` (y `-o xtrace`) activan/desactivan la traza de
 * la shell interactiva; el resto de las opciones se acepta sin efecto visible.
 */
export const set: CommandHandler = {
  name: 'set',
  execute: (args, flags = []) => {
    if (flags.length === 0 && args.length === 0) {
      const vars: Record<string, string> = { BASH: '/bin/bash', ...defaultVars(), _: '-' };
      const lines = Object.keys(vars).sort().map((k) => `${k}=${vars[k]}`);
      return { stdout: lines.join('\n') + '\n', stderr: '', exitCode: 0 };
    }

    const store = useTerminalStore.getState();
    const rest = [...args];
    let xtrace = store.xtrace ?? false;
    // El parser entrega `-x` como flag, pero `+x` llega como argumento: ambos cuentan.
    const tokens = [...flags, ...args.filter((a) => /^[+-]/.test(a))];
    for (const flag of tokens) {
      const enable = !flag.startsWith('+');
      const letters = flag.replace(/^[-+]/, '');
      for (let i = 0; i < letters.length; i++) {
        const ch = letters[i];
        if (ch === 'o') {
          const optName = rest.shift();
          if (optName === 'xtrace') xtrace = enable;
          break;
        }
        if (ch === 'x') xtrace = enable;
      }
    }
    if (xtrace !== (store.xtrace ?? false)) {
      store.updateSession?.({ xtrace });
    }
    return { stdout: '', stderr: '', exitCode: 0 };
  },
};
