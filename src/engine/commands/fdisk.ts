import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { formatTable, type ColumnSpec } from '../table';

const PARTITION_COLUMNS: ColumnSpec[] = [
  { header: 'Disposit.' },
  { header: 'Inicio', align: 'right' },
  { header: 'Fin', align: 'right' },
  { header: 'Sectores', align: 'right' },
  { header: 'Tamaño', align: 'right' },
  { header: 'Tipo' },
];

const DISKS: { dev: string; size: string; partitions: { name: string; type: string; size: string }[] }[] = [
  { dev: '/dev/sda', size: '100 GiB', partitions: [{ name: '/dev/sda1', type: 'Linux filesystem', size: '95 GiB' }, { name: '/dev/sda2', type: 'Linux filesystem', size: '5 GiB' }] },
  { dev: '/dev/sdb', size: '50 GiB', partitions: [{ name: '/dev/sdb1', type: 'Linux filesystem', size: '50 GiB' }] },
];

export const fdisk: CommandHandler = {
  name: 'fdisk',
  execute: (args, flags) => {
    const store = useTerminalStore.getState();
    void store;
    if (!flags.includes('-l') && !flags.includes('--list')) {
      const dev = args[0] ?? '';
      // F7: un disco inexistente se reporta como tal, no como "modo interactivo".
      if (dev && !DISKS.some((d) => d.dev === dev || d.partitions.some((p) => p.name === dev))) {
        return { stdout: '', stderr: `fdisk: ${dev}: No existe el dispositivo\n`, exitCode: 1 };
      }
      return { stdout: '', stderr: `fdisk: uso interactivo no soportado; probá: fdisk -l ${dev}`.trim() + '\n', exitCode: 1 };
    }
    const filter = args[0];
    const disks = filter ? DISKS.filter((d) => d.dev === filter || d.partitions.some((p) => p.name === filter)) : DISKS;
    if (disks.length === 0) return { stdout: '', stderr: `fdisk: ${filter}: no existe el dispositivo`, exitCode: 1 };
    const lines: string[] = [];
    for (const d of disks) {
      lines.push(`Disco ${d.dev}: ${d.size}, bytes: 107374182400, sectores: 209715200`);
      lines.push('Modelo: VBOX HARDDISK');
      lines.push('Sector size (logical/physical): 512 bytes / 512 bytes');
      lines.push('');
      lines.push(...formatTable(PARTITION_COLUMNS, d.partitions.map((p) => [p.name, 2048, 1000000, 998000, p.size, p.type]), '  ').split('\n'));
      lines.push('');
    }
    return { stdout: lines.join('\n'), stderr: '', exitCode: 0 };
  },
};
