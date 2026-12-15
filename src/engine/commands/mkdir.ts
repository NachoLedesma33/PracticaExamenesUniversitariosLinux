import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath, dirname } from '../../utils';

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
          if (!store.nodeExists(currentPath)) {
            if (!store.createDir(currentPath)) {
              const pdir = currentPath.split('/').slice(0, -1).join('/') || '/';
              const pnode = store.getNode(pdir);
              results.push(pnode
                ? `mkdir: no se puede crear el directorio '${arg}': Permission denied`
                : `mkdir: no se puede crear el directorio '${arg}': No existe el archivo o el directorio`);
              break;
            }
          }
        }
      } else {
        const parentDir = dirname(resolved);
        if (!store.nodeExists(parentDir)) {
          results.push(`mkdir: no se puede crear el directorio '${arg}': No existe el archivo o el directorio`);
          continue;
        }
        if (!store.createDir(resolved)) {
          const parentNode = store.getNode(parentDir);
          results.push(parentNode
            ? `mkdir: no se puede crear el directorio '${arg}': Permission denied`
            : `mkdir: no se puede crear el directorio '${arg}': No existe el archivo o el directorio`);
        }
      }
    }

    const errs = results.filter(r => r).join('\n');
    return { stdout: '', stderr: errs, exitCode: errs ? 1 : 0 };
  },
};
