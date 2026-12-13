import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';

export const umount: CommandHandler = {
  name: 'umount',
  execute: (args, flags) => {
    const store = useTerminalStore.getState() as any;
    let mounts: any[] = [...(store.mounts ?? [])];

    if (flags.includes('-a') || flags.includes('--all')) {
      mounts = mounts.filter((m) => m.target === '/' || m.target === '/home');
      store.updateSession?.({ mounts });
      return { stdout: '', stderr: '', exitCode: 0 };
    }

    const target = args[0];
    if (!target) return { stdout: '', stderr: 'umount: falta un punto de montaje', exitCode: 1 };
    const resolved = resolvePath(store.cwd, target);
    const idx = mounts.findIndex((m) => m.target === resolved || m.source === target);
    if (flags.includes('-r') || flags.includes('--recursive')) {
      // lazy/recursive: desmontar igual
    }
    if (idx < 0) {
      return { stdout: '', stderr: `umount: ${target}: no está montado`, exitCode: 1 };
    }
    mounts.splice(idx, 1);
    store.updateSession?.({ mounts });
    return { stdout: '', stderr: '', exitCode: 0 };
  },
};
