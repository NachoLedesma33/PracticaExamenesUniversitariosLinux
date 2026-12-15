import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';
import { DEFAULT_ACTIVE_SWAPS, type SwapEntry } from '../../store/slices/sessionSlice';
import { pathErrorKind, PATH_ERROR_MESSAGES } from '../path-error';
import { formatTable, type ColumnSpec } from '../table';

const COLUMNS: ColumnSpec[] = [
  { header: 'NOMBRE' },
  { header: 'TIPO' },
  { header: 'TAMAÑO', align: 'right' },
  { header: 'USED', align: 'right' },
  { header: 'PRIO', align: 'right' },
];

function activeSwaps(store: ReturnType<typeof useTerminalStore.getState>): SwapEntry[] {
  return store.swaps ?? DEFAULT_ACTIVE_SWAPS.map((s) => ({ ...s }));
}

function summary(store: ReturnType<typeof useTerminalStore.getState>): string {
  const rows = activeSwaps(store).map((s) => [s.name, s.type, s.sizeKiB, 0, -2]);
  return formatTable(COLUMNS, rows, '  ') + '\n';
}

export const swapon: CommandHandler = {
  name: 'swapon',
  execute: (args, flags) => {
    const store = useTerminalStore.getState();
    if (flags.includes('-s') || flags.includes('--summary') || flags.includes('--show') || args.length === 0) {
      return { stdout: summary(store), stderr: '', exitCode: 0 };
    }

    const device = args.find((a) => !a.startsWith('-')) ?? args[0];
    if (!device) {
      return { stdout: summary(store), stderr: '', exitCode: 0 };
    }
    // F7: existencia, tipo, firma de swap y activación previa.
    const resolved = resolvePath(store.cwd, device);
    const node = store.getNodeResolved(resolved);
    if (!node) {
      const kind = pathErrorKind(store, resolved, device) ?? 'ENOENT';
      return { stdout: '', stderr: `swapon: ${device}: ${PATH_ERROR_MESSAGES[kind]}`, exitCode: 1 };
    }
    if (node.type === 'd') {
      return { stdout: '', stderr: `swapon: ${device}: Es un directorio`, exitCode: 1 };
    }
    const swaps = activeSwaps(store);
    if (swaps.some((s) => s.name === resolved || s.display === device)) {
      return { stdout: '', stderr: `swapon: ${device}: ya está activado`, exitCode: 1 };
    }
    const signature = (store.swapSignatures ?? []).find((s) => s.path === resolved);
    if (!signature) {
      return { stdout: '', stderr: `swapon: ${device}: no es un área de swap`, exitCode: 1 };
    }
    swaps.push({
      name: resolved,
      display: device,
      type: node.type === 'b' ? 'partition' : 'file',
      sizeKiB: signature.sizeKiB,
    });
    store.updateSession?.({ swaps });
    return { stdout: '', stderr: '', exitCode: 0 };
  },
};
