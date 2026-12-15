import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath, basename } from '../../utils';
import { shiftConfirmAnswer } from '../expansion';
import { canRead } from '../access';
import { pathErrorKind, PATH_ERROR_MESSAGES } from '../path-error';

export const cp: CommandHandler = {
  name: 'cp',
  execute: (args, flags) => {
    if (args.length < 2) {
      return { stdout: '', stderr: 'cp: faltan operandos', exitCode: 1 };
    }

    const store = useTerminalStore.getState();
    const recursive = flags.includes('-r') || flags.includes('-R') || flags.includes('--recursive');
    const interactive = flags.includes('-i') || flags.includes('--interactive');
    const destArg = args[args.length - 1];
    const sources = args.slice(0, -1);

    const destResolved = resolvePath(store.cwd, destArg);
    const destNode = store.getNode(destResolved);
    const destIsDir = destNode?.type === 'd';

    // F7: ¿hay algún archivo ilegible en el árbol? Se verifica ANTES de copiar
    // (y antes del prompt -i): si algo no se puede leer, no se crea nada.
    const unreadableInTree = (absPath: string): boolean => {
      const node = store.getNode(absPath);
      if (!node) return false;
      const resolved = store.getNodeResolved(absPath);
      if (node.type === 'd') {
        if (resolved && !canRead(resolved.permissions)) return true;
        for (const e of store.listDir(absPath) ?? []) {
          const child = absPath === '/' ? `/${e}` : `${absPath}/${e}`;
          if (unreadableInTree(child)) return true;
        }
        return false;
      }
      if (node.type === 'l') return resolved?.type === '-' ? !canRead(resolved.permissions) : false;
      return node.type === '-' ? !canRead(node.permissions) : false;
    };

    for (const src of sources) {
      const srcResolved = resolvePath(store.cwd, src);
      const srcNode = store.getNode(srcResolved);
      const srcResolvedNode = store.getNodeResolved(srcResolved);
      if (!srcNode || !srcResolvedNode) {
        const kind = pathErrorKind(store, srcResolved, src) ?? 'ENOENT';
        return { stdout: '', stderr: `cp: no se puede obtener información de '${src}': ${PATH_ERROR_MESSAGES[kind]}`, exitCode: 1 };
      }
      if (srcNode.type === 'd' && !recursive) {
        return { stdout: '', stderr: `cp: se omitió el directorio '${src}'`, exitCode: 1 };
      }
      if (unreadableInTree(srcResolved)) {
        return { stdout: '', stderr: `cp: no se puede copiar '${src}': Permission denied`, exitCode: 1 };
      }

      let destPath: string;
      if (destIsDir) {
        destPath = destResolved + '/' + basename(src);
      } else {
        destPath = destResolved;
      }

      if (interactive && store.nodeExists(destPath)) {
        if (shiftConfirmAnswer() === false) continue;
      }

      if (!store.copyNode(srcResolved, destPath)) {
        return { stdout: '', stderr: `cp: no se puede copiar '${src}': Permission denied`, exitCode: 1 };
      }
    }

    return { stdout: '', stderr: '', exitCode: 0 };
  },
};
