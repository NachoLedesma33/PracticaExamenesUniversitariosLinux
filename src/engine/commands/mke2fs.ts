import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';

export const mke2fs: CommandHandler = {
  name: 'mke2fs',
  execute: (args, flags) => {
    const store = useTerminalStore.getState() as any;
    const tIdx = flags.indexOf('-t');
    let fstype = tIdx >= 0 ? args[0] : 'ext4';
    const dev = tIdx >= 0 ? (args[1] ?? '') : (args[0] ?? '');
    if (!dev) return { stdout: '', stderr: 'mke2fs: falta el dispositivo', exitCode: 1 };
    const node = store.getNode(dev);
    if (!node) return { stdout: '', stderr: `mke2fs: ${dev}: No existe el archivo o el directorio`, exitCode: 1 };

    const mounts = [...(store.mounts ?? [])];
    const existing = mounts.find((m: any) => m.source === dev);
    if (existing) existing.type = fstype;
    else mounts.push({ source: dev, target: '', type: fstype, options: 'rw' });
    store.updateSession?.({ mounts, messagesLog: [...(store.messagesLog ?? []), `mke2fs -t ${fstype} ${dev}`] });

    return {
      stdout: `mke2fs 1.47.0 (5-Feb-2023)\nCreando sistema de archivos ${fstype} en ${dev} ...\ndone\n`,
      stderr: '', exitCode: 0,
    };
  },
};
