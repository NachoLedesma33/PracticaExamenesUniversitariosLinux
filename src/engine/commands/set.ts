import type { CommandHandler } from '../../types';
import { defaultVars } from '../expansion';

/** `set` sin opciones: lista todas las variables de la shell (defaults + sesión), ordenadas. */
export const set: CommandHandler = {
  name: 'set',
  execute: () => {
    const vars: Record<string, string> = { BASH: '/bin/bash', ...defaultVars(), _: '-' };
    const lines = Object.keys(vars).sort().map((k) => `${k}=${vars[k]}`);
    return { stdout: lines.join('\n') + '\n', stderr: '', exitCode: 0 };
  },
};
