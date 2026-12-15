import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';
import { canWrite } from '../access';
import { pathErrorKind, PATH_ERROR_MESSAGES } from '../path-error';

export const mkswap: CommandHandler = {
  name: 'mkswap',
  execute: (args) => {
    const store = useTerminalStore.getState();
    const device = args[0];
    if (!device) {
      return { stdout: '', stderr: 'mkswap: falta el dispositivo', exitCode: 1 };
    }
    // F7: existencia, tipo y escritura antes de "formatear" el área de swap.
    const resolved = resolvePath(store.cwd, device);
    const node = store.getNodeResolved(resolved);
    if (!node) {
      const kind = pathErrorKind(store, resolved, device) ?? 'ENOENT';
      return { stdout: '', stderr: `mkswap: ${device}: ${PATH_ERROR_MESSAGES[kind]}`, exitCode: 1 };
    }
    if (node.type === 'd') {
      return { stdout: '', stderr: `mkswap: ${device}: Es un directorio`, exitCode: 1 };
    }
    if (node.type !== '-' && node.type !== 'b') {
      return { stdout: '', stderr: `mkswap: ${device}: No es un dispositivo de bloque ni un archivo regular`, exitCode: 1 };
    }
    if (!canWrite(node.permissions)) {
      return { stdout: '', stderr: `mkswap: ${device}: Permission denied`, exitCode: 1 };
    }

    const sizeArg = args[1] && /^\d+$/.test(args[1]) ? parseInt(args[1], 10) : undefined;
    const sizeKiB = sizeArg ?? (node.type === '-' ? Math.max(1, Math.ceil((node.content?.length ?? 0) / 1024)) : 1536);
    const signatures = [...(store.swapSignatures ?? [])].filter((s) => s.path !== resolved);
    signatures.push({ path: resolved, sizeKiB });
    store.updateSession?.({ swapSignatures: signatures });

    return { stdout: `Configurando espacio de intercambio versión 1, tamaño = ${sizeKiB} KiB\n`, stderr: '', exitCode: 0 };
  },
};
