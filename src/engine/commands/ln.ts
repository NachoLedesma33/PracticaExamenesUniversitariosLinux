import type { CommandHandler, VFSNode } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath, basename, missingFileNoOutput } from '../../utils';
import { getNextInode } from '../../data/vfs-template';

export const ln: CommandHandler = {
  name: 'ln',
  execute: (args, flags) => {
    if (args.length < 2) {
      return { stdout: '', stderr: 'ln: faltan operandos', exitCode: 1 };
    }

    const store = useTerminalStore.getState();
    const isSym = flags.includes('-s');

    const sources = isSym ? [args[0]] : args.slice(0, -1);
    const destArg = args[args.length - 1];
    const destResolved = resolvePath(store.cwd, destArg);
    const destNode = store.getNode(destResolved);

    for (const src of sources) {
      const srcResolved = resolvePath(store.cwd, src);
      const srcNode = store.getNode(srcResolved);
      // Un symlink puede apuntar a un destino inexistente (colgante), como en GNU ln -s.
      if (!srcNode && !isSym) {
        return missingFileNoOutput('ln',
          `ln: no se puede acceder a '${src}': No existe el archivo`,
          `Creá el archivo primero: touch ${src}`);
      }

      if (isSym) {
        const linkName = destNode?.type === 'd'
          ? destResolved + '/' + basename(src)
          : destResolved;

        const now = Date.now();
        const symNode: VFSNode = {
          name: basename(linkName),
          type: 'l',
          permissions: { owner: 'usuario', group: 'usuarios', mode: 'rwxrwxrwx' },
          inode: getNextInode(),
          linkTarget: resolvePath(store.cwd, src),
          mtime: now, atime: now, ctime: now,
        };
        store.setNode(linkName, symNode);
      } else {
        if (!srcNode) continue; // inalcanzable: ya retornó arriba sin -s
        if (destNode?.type === 'd') {
          const targetPath = destResolved + '/' + srcNode.name;
          store.setNode(targetPath, { ...srcNode, inode: srcNode.inode });
        } else {
          store.setNode(destResolved, { ...srcNode, inode: srcNode.inode });
        }
      }
    }

    return { stdout: '', stderr: '', exitCode: 0 };
  },
};
