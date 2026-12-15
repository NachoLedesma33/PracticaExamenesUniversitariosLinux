import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath, dirname } from '../../utils';
import { pathErrorKind, PATH_ERROR_MESSAGES } from '../path-error';

export const mkdir: CommandHandler = {
  name: 'mkdir',
  execute: (args, flags) => {
    if (args.length === 0) {
      return { stdout: '', stderr: 'mkdir: falta un operando', exitCode: 1 };
    }

    const store = useTerminalStore.getState();
    const parent = flags.includes('-p');
    const results: string[] = [];

    for (const arg of args) {
      const resolved = resolvePath(store.cwd, arg);

      if (store.nodeExists(resolved)) {
        if (parent) continue;
        results.push(`mkdir: no se puede crear el directorio '${arg}': El archivo ya existe`);
        continue;
      }

      if (parent) {
        const parts = resolved.split('/').filter(Boolean);
        let currentPath = '';
        for (let i = 0; i < parts.length; i++) {
          currentPath += '/' + parts[i];
          const currentNode = store.getNodeResolved(currentPath);
          if (currentNode && currentNode.type !== 'd') {
            // F7: un prefijo que no es directorio no es un simple "permiso denegado".
            results.push(`mkdir: no se puede crear el directorio '${arg}': No es un directorio`);
            break;
          }
          if (!currentNode) {
            if (!store.createDir(currentPath)) {
              const pdir = currentPath.split('/').slice(0, -1).join('/') || '/';
              const pnode = store.getNodeResolved(pdir);
              if (!pnode) {
                const kind = pathErrorKind(store, currentPath, arg) ?? 'ENOENT';
                results.push(`mkdir: no se puede crear el directorio '${arg}': ${PATH_ERROR_MESSAGES[kind]}`);
              } else if (pnode.type !== 'd') {
                results.push(`mkdir: no se puede crear el directorio '${arg}': No es un directorio`);
              } else {
                results.push(`mkdir: no se puede crear el directorio '${arg}': Permission denied`);
              }
              break;
            }
          }
        }
      } else {
        const parentDir = dirname(resolved);
        const parentNode = store.getNodeResolved(parentDir);
        if (!parentNode) {
          const kind = pathErrorKind(store, resolved, arg) ?? 'ENOENT';
          results.push(`mkdir: no se puede crear el directorio '${arg}': ${PATH_ERROR_MESSAGES[kind]}`);
          continue;
        }
        if (parentNode.type !== 'd') {
          results.push(`mkdir: no se puede crear el directorio '${arg}': No es un directorio`);
          continue;
        }
        if (!store.createDir(resolved)) {
          results.push(`mkdir: no se puede crear el directorio '${arg}': Permission denied`);
        }
      }
    }

    const errs = results.filter(r => r).join('\n');
    return { stdout: '', stderr: errs, exitCode: errs ? 1 : 0 };
  },
};
