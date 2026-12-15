import type { CommandHandler } from '../../types';

/** `exit [n]`: cierra la sesión; con argumento numérico ese es el código de salida. */
export const exitCmd: CommandHandler = {
  name: 'exit',
  execute: (args) => {
    const raw = args[0];
    if (raw !== undefined) {
      if (!/^-?\d+$/.test(raw)) {
        return { stdout: '', stderr: `exit: ${raw}: no es un número válido`, exitCode: 1 };
      }
      const code = ((parseInt(raw, 10) % 256) + 256) % 256;
      return { stdout: 'logout\n', stderr: '', exitCode: code };
    }
    return { stdout: 'logout\n', stderr: '', exitCode: 0 };
  },
};
