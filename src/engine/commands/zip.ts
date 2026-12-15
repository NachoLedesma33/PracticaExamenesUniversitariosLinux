import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath, dirname } from '../../utils';
import { canRead, canWrite } from '../access';
import { pathErrorKind, PATH_ERROR_MESSAGES } from '../path-error';

export const zip: CommandHandler = {
  name: 'zip',
  execute: (args, flags) => {
    if (args.length < 2) {
      return { stdout: '', stderr: 'zip: uso: zip [-r] archivo.zip archivos...', exitCode: 1 };
    }
    const store = useTerminalStore.getState();
    const target = args[0];
    const files = args.slice(1);
    const resolved = resolvePath(store.cwd, target);
    const recursive = flags.includes('-r') || flags.includes('--recurse-paths');

    // F7: validar fuentes (existencia/lectura) antes de crear el archivo.
    const unreadableInTree = (absPath: string): boolean => {
      const node = store.getNode(absPath);
      if (!node) return false;
      const nodeResolved = store.getNodeResolved(absPath);
      if (node.type === 'd') {
        if (nodeResolved && !canRead(nodeResolved.permissions)) return true;
        for (const e of store.listDir(absPath) ?? []) {
          const child = absPath === '/' ? `/${e}` : `${absPath}/${e}`;
          if (unreadableInTree(child)) return true;
        }
        return false;
      }
      if (node.type === 'l') return nodeResolved?.type === '-' ? !canRead(nodeResolved.permissions) : false;
      return node.type === '-' ? !canRead(node.permissions) : false;
    };

    const added: string[] = [];
    for (const f of files) {
      const fr = resolvePath(store.cwd, f);
      const node = store.getNodeResolved(fr);
      if (!node) {
        const kind = pathErrorKind(store, fr, f) ?? 'ENOENT';
        return { stdout: '', stderr: `zip: ${f}: ${PATH_ERROR_MESSAGES[kind]}`, exitCode: 1 };
      }
      if (node.type === '-' && !canRead(node.permissions)) {
        return { stdout: '', stderr: `zip: ${f}: Permission denied`, exitCode: 1 };
      }
      if (node.type === 'd' && recursive && unreadableInTree(fr)) {
        return { stdout: '', stderr: `zip: ${f}: Permission denied`, exitCode: 1 };
      }
      added.push(f);
    }

    // F7: validar el destino antes de escribir (directorio solo-lectura, etc.).
    const existingTarget = store.getNodeResolved(resolved);
    if (existingTarget?.type === 'd') {
      return { stdout: '', stderr: `zip: ${target}: Es un directorio`, exitCode: 1 };
    }
    if (existingTarget?.type === '-' && !canWrite(existingTarget.permissions)) {
      return { stdout: '', stderr: `zip: ${target}: Permission denied`, exitCode: 1 };
    }
    if (!existingTarget) {
      const parentPath = dirname(resolved);
      const parent = store.getNodeResolved(parentPath);
      if (!parent) {
        const kind = pathErrorKind(store, resolved, target) ?? 'ENOENT';
        return { stdout: '', stderr: `zip: ${target}: ${PATH_ERROR_MESSAGES[kind]}`, exitCode: 1 };
      }
      if (parent.type !== 'd') {
        return { stdout: '', stderr: `zip: ${target}: No es un directorio`, exitCode: 1 };
      }
      if (!canWrite(parent.permissions)) {
        return { stdout: '', stderr: `zip: ${target}: Permission denied`, exitCode: 1 };
      }
    }

    const fileList = added.join(', ');
    if (!store.createFile(resolved, `[zip archive containing: ${fileList}]`)) {
      return { stdout: '', stderr: `zip: ${target}: Permission denied`, exitCode: 1 };
    }

    return {
      stdout: added.map(f => `  adding: ${f} (stored 0%)`).join('\n') + '\n',
      stderr: '',
      exitCode: 0,
    };
  },
};
