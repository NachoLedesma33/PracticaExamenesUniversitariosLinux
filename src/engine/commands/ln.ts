import type { CommandHandler, VFSNode } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath, basename, dirname, missingFileNoOutput } from '../../utils';
import { getNextInode } from '../../data/vfs-template';
import { canWrite } from '../access';
import { pathErrorKind, PATH_ERROR_MESSAGES } from '../path-error';

export const ln: CommandHandler = {
  name: 'ln',
  execute: (args, flags) => {
    if (args.length < 2) {
      return { stdout: '', stderr: 'ln: faltan operandos', exitCode: 1 };
    }

    const store = useTerminalStore.getState();
    const isSym = flags.includes('-s') || flags.includes('--symbolic');
    const force = flags.includes('-f') || flags.includes('--force');

    const sources = isSym ? [args[0]] : args.slice(0, -1);
    const destArg = args[args.length - 1];
    const destResolved = resolvePath(store.cwd, destArg);
    const destNode = store.getNode(destResolved);

    for (const src of sources) {
      const srcResolved = resolvePath(store.cwd, src);
      const srcNode = store.getNode(srcResolved);
      const srcResolvedNode = store.getNodeResolved(srcResolved);
      // Un symlink puede apuntar a un destino inexistente (colgante), como en GNU ln -s.
      if (!srcNode && !isSym) {
        return missingFileNoOutput('ln',
          `ln: no se puede acceder a '${src}': No existe el archivo`,
          `Creá el archivo primero: touch ${src}`);
      }
      // F7: no se puede crear un enlace duro a un directorio.
      if (!isSym && (srcResolvedNode?.type === 'd' || srcNode?.type === 'd')) {
        return { stdout: '', stderr: `ln: no se puede crear enlace duro a '${src}': Es un directorio`, exitCode: 1 };
      }

      const linkName = destNode?.type === 'd'
        ? destResolved + '/' + basename(src)
        : destResolved;

      // F7: destino existente sin -f -> error, no pisar en silencio.
      const existing = store.getNode(linkName);
      if (existing && !force) {
        return { stdout: '', stderr: `ln: no se puede crear enlace '${destArg}': Archivo ya existe`, exitCode: 1 };
      }
      if (existing?.type === 'd') {
        return { stdout: '', stderr: `ln: no se puede crear enlace '${destArg}': Es un directorio`, exitCode: 1 };
      }
      // F7: el directorio padre debe existir y ser escribible antes de crear.
      if (!existing) {
        const parent = store.getNodeResolved(dirname(linkName));
        if (!parent) {
          const kind = pathErrorKind(store, linkName, destArg) ?? 'ENOENT';
          return { stdout: '', stderr: `ln: no se puede crear enlace '${destArg}': ${PATH_ERROR_MESSAGES[kind]}`, exitCode: 1 };
        }
        if (parent.type !== 'd') {
          return { stdout: '', stderr: `ln: no se puede crear enlace '${destArg}': No es un directorio`, exitCode: 1 };
        }
        if (!canWrite(parent.permissions)) {
          return { stdout: '', stderr: `ln: no se puede crear enlace '${destArg}': Permission denied`, exitCode: 1 };
        }
      } else {
        const parent = store.getNodeResolved(dirname(linkName));
        if (parent && !canWrite(parent.permissions)) {
          return { stdout: '', stderr: `ln: no se puede crear enlace '${destArg}': Permission denied`, exitCode: 1 };
        }
      }

      const now = Date.now();
      if (isSym) {
        const symNode: VFSNode = {
          name: basename(linkName),
          type: 'l',
          permissions: { owner: store.user || 'usuario', group: 'usuarios', mode: 'rwxrwxrwx' },
          inode: getNextInode(),
          // Como en GNU, el destino se guarda tal cual se escribió (un
          // relativo se resuelve contra el directorio del enlace, no el cwd).
          linkTarget: src,
          mtime: now, atime: now, ctime: now,
        };
        if (!store.setNode(linkName, symNode)) {
          return { stdout: '', stderr: `ln: no se puede crear enlace '${destArg}': Permission denied`, exitCode: 1 };
        }
      } else {
        if (!srcNode) continue; // inalcanzable: ya retornó arriba sin -s
        const ok = store.setNode(linkName, { ...srcNode, name: basename(linkName), inode: srcNode.inode });
        if (!ok) {
          return { stdout: '', stderr: `ln: no se puede crear enlace '${destArg}': Permission denied`, exitCode: 1 };
        }
      }
    }

    return { stdout: '', stderr: '', exitCode: 0 };
  },
};
