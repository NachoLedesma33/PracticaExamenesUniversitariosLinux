import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';
import { DEFAULT_ACTIVE_SWAPS } from '../../store/slices/sessionSlice';
import { pathErrorKind, PATH_ERROR_MESSAGES } from '../path-error';

export const swapoff: CommandHandler = {
  name: 'swapoff',
  execute: (args, flags = []) => {
    if (flags.length > 0) {
      return { stdout: '', stderr: `swapoff: opción desconocida '${flags[0]}'`, exitCode: 1 };
    }

    const device = args[0];
    if (!device) {
      return { stdout: '', stderr: 'swapoff: se esperaba dispositivo', exitCode: 1 };
    }

    const store = useTerminalStore.getState();
    const resolved = resolvePath(store.cwd, device);
    const swaps = [...(store.swaps ?? DEFAULT_ACTIVE_SWAPS.map((s) => ({ ...s })))];
    const idx = swaps.findIndex((s) => s.name === resolved || s.display === device || s.name === device);
    if (idx < 0) {
      if (!store.getNodeResolved(resolved)) {
        const kind = pathErrorKind(store, resolved, device) ?? 'ENOENT';
        return { stdout: '', stderr: `swapoff: ${device}: ${PATH_ERROR_MESSAGES[kind]}`, exitCode: 1 };
      }
      return { stdout: '', stderr: `swapoff: ${device}: no está activado`, exitCode: 1 };
    }
    swaps.splice(idx, 1);
    store.updateSession?.({ swaps });
    return { stdout: `swapoff: ${device} desactivado\n`, stderr: '', exitCode: 0 };
  },
};
