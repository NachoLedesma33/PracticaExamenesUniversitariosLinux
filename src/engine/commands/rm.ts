import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath, dirname } from '../../utils';
import { canWrite } from '../access';
import { shiftConfirmAnswer } from '../expansion';

export const rm: CommandHandler = {
  name: 'rm',
  execute: (args, flags) => {
    if (args.length === 0) {
      return { stdout: '', stderr: 'rm: falta un operando', exitCode: 1 };
    }

    const store = useTerminalStore.getState();
    const recursive = flags.includes('-r') || flags.includes('-R') || flags.includes('--recursive');
    const force = flags.includes('-f') || flags.includes('--force');
    const interactive = flags.includes('-i') || flags.includes('--interactive');

    for (const arg of args) {
      const resolved = resolvePath(store.cwd, arg);
      const node = store.getNode(resolved);
      if (!node) {
        if (force) continue;
        return { stdout: '', stderr: `rm: no se puede eliminar '${arg}': No existe el archivo o el directorio`, exitCode: 1 };
      }
      if (node.type === 'd' && !recursive && !flags.includes('-d')) {
        return { stdout: '', stderr: `rm: no se puede eliminar '${arg}': Es un directorio`, exitCode: 1 };
      }
      // Recién acá se consume la respuesta -i: la validación va antes que el
      // prompt, y los operandos inválidos no gastan respuestas de la cola.
      if (interactive && !force) {
        const answer = shiftConfirmAnswer();
        if (answer === false) continue;
      }
      const parent = store.getNode(dirname(resolved));
      if (parent && !canWrite(parent.permissions)) {
        return { stdout: '', stderr: `rm: no se puede eliminar '${arg}': Permission denied`, exitCode: 1 };
      }
      if (node.attributes?.includes('i') || node.attributes?.includes('a')) {
        return { stdout: '', stderr: `rm: no se puede eliminar '${arg}': Operation not permitted`, exitCode: 1 };
      }
      const ok = store.removeNode(resolved);
      if (!ok) {
        if (force) continue;
        return { stdout: '', stderr: `rm: no se puede eliminar '${arg}': Operation not permitted`, exitCode: 1 };
      }
    }

    return { stdout: '', stderr: '', exitCode: 0 };
  },
};
