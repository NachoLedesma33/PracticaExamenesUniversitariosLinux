import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath, dirname } from '../../utils';
import { canWrite } from '../access';
import { pathErrorKind, PATH_ERROR_MESSAGES } from '../path-error';

export const touch: CommandHandler = {
  name: 'touch',
  execute: (args) => {
    if (args.length === 0) {
      return { stdout: '', stderr: 'touch: falta un operando', exitCode: 1 };
    }

    const store = useTerminalStore.getState();
    const errors: string[] = [];
    for (const arg of args) {
      const resolved = resolvePath(store.cwd, arg);
      const node = store.getNodeResolved(resolved);
      if (node) {
        // F7: tocar un archivo existente exige escritura o ser su dueño
        // (mismo criterio que utimens): ajeno de solo lectura -> error claro.
        const isOwner = node.permissions.owner === (store.user || 'usuario');
        if (!canWrite(node.permissions) && !isOwner && store.user !== 'root') {
          errors.push(`touch: no se puede efectuar 'touch' en '${arg}': Permission denied`);
          continue;
        }
        if (!store.touchNode(resolved)) {
          errors.push(`touch: no se puede efectuar 'touch' en '${arg}': Permission denied`);
        }
        continue;
      }
      const ok = store.createFile(resolved);
      if (!ok) {
        const parent = store.getNodeResolved(dirname(resolved));
        if (!parent) {
          const kind = pathErrorKind(store, resolved, arg) ?? 'ENOENT';
          errors.push(`touch: no se puede efectuar 'touch' en '${arg}': ${PATH_ERROR_MESSAGES[kind]}`);
        } else if (parent.type !== 'd') {
          errors.push(`touch: no se puede efectuar 'touch' en '${arg}': No es un directorio`);
        } else {
          errors.push(`touch: no se puede efectuar 'touch' en '${arg}': Permission denied`);
        }
      }
    }

    return { stdout: '', stderr: errors.join('\n'), exitCode: errors.length ? 1 : 0 };
  },
};
