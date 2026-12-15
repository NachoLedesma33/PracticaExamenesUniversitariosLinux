import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';

export const mke2fs: CommandHandler = {
  name: 'mke2fs',
  execute: (args, flags) => {
    const store = useTerminalStore.getState();
    const tIdx = flags.indexOf('-t');
    const fstype = tIdx >= 0 ? args[0] : 'ext4';
    const dev = tIdx >= 0 ? (args[1] ?? '') : (args[0] ?? '');
    if (!dev) return { stdout: '', stderr: 'mke2fs: falta el dispositivo', exitCode: 1 };
    const node = store.getNodeResolved(resolvePath(store.cwd, dev));
    if (!node) return { stdout: '', stderr: `mke2fs: ${dev}: No existe el archivo o el directorio`, exitCode: 1 };
    // F7: mke2fs solo formatea dispositivos de bloque.
    if (node.type !== 'b') return { stdout: '', stderr: `mke2fs: ${dev}: No es un dispositivo de bloque`, exitCode: 1 };

    // Formatear NO monta: queda registrado en formattedDevices (antes
    // empujaba una entrada con target '' que contaminaba `mount`/`df`).
    const mounts = [...(store.mounts ?? [])];
    const existing = mounts.find((m) => m.source === dev);
    if (existing) existing.type = fstype;
    const formattedDevices = (store.formattedDevices ?? []).filter((f) => f.device !== dev);
    formattedDevices.push({ device: dev, type: fstype });
    store.updateSession?.({
      mounts, formattedDevices,
      messagesLog: [...(store.messagesLog ?? []), `mke2fs -t ${fstype} ${dev}`],
    });

    return {
      stdout: `mke2fs 1.47.0 (5-Feb-2023)\nCreando sistema de archivos ${fstype} en ${dev} ...\ndone\n`,
      stderr: '', exitCode: 0,
    };
  },
};
