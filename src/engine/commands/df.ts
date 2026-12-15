import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';
import { DEFAULT_MOUNTS } from '../../store/slices/sessionSlice';
import { formatTable, type ColumnSpec } from '../table';

interface Row { fs: string; type: string; kb: number; used: number; avail: number; usePct: number; mount: string; inodes: number }

type MountsState = { mounts?: { source: string; target: string; type: string }[] };

// Tamaños deterministas para los montajes por defecto del simulador (F5:
// df deriva sus filas de los montajes de sesión, no de una tabla propia).
const PRESETS: Record<string, Omit<Row, 'fs' | 'type' | 'mount'>> = {
  '/dev/sda1|/': { kb: 10240000, used: 4718592, avail: 5013504, usePct: 49, inodes: 6553600 },
  '/dev/sda2|/home': { kb: 471859200, used: 209715200, avail: 238144000, usePct: 47, inodes: 30146560 },
  'tmpfs|/tmp': { kb: 8192000, used: 2408448, avail: 5783552, usePct: 30, inodes: 2048000 },
  'proc|/proc': { kb: 0, used: 0, avail: 0, usePct: 0, inodes: 1024 },
  'sysfs|/sys': { kb: 0, used: 0, avail: 0, usePct: 0, inodes: 1024 },
  '/dev/sdc1|/media/KINGSTON': { kb: 31257600, used: 4000000, avail: 27257600, usePct: 13, inodes: 1024 },
};

function rowsFromMounts(store: MountsState): Row[] {
  const mounts = store.mounts ?? DEFAULT_MOUNTS;
  return mounts
    .filter((m) => m.target)
    .map((m) => {
      const preset = PRESETS[`${m.source}|${m.target}`] ?? { kb: 10240000, used: 0, avail: 10240000, usePct: 0, inodes: 6553600 };
      return { fs: m.source, type: m.type, mount: m.target, ...preset };
    });
}

function fmtHuman(kb: number): string {
  if (kb >= 1024 * 1024) return `${(kb / (1024 * 1024)).toFixed(1).replace(/\.0$/, '')}G`;
  if (kb >= 1024) return `${(kb / 1024).toFixed(1).replace(/\.0$/, '')}M`;
  return `${kb}K`;
}

export const df: CommandHandler = {
  name: 'df',
  execute: (args, flags) => {
    const store = useTerminalStore.getState();
    const human = flags.includes('-h') || flags.includes('--human-readable');
    const mega = flags.includes('-m');
    const kilo = flags.includes('-k');
    const inodes = flags.includes('-i');
    void kilo;

    const allRows = rowsFromMounts(store);
    let rows = [...allRows];
    const errors: string[] = [];
    if (args.length > 0) {
      rows = [];
      const seen = new Set<string>();
      for (const target of args) {
        const resolved = resolvePath(store.cwd, target);
        if (!store.getNode(resolved)) {
          errors.push(`df: ${target}: No existe el fichero o directorio`);
          continue;
        }
        // montaje más específico que contiene al path
        const match = allRows.filter((r) => resolved === r.mount || resolved.startsWith(r.mount === '/' ? '/' : r.mount + '/'))
          .sort((a, b) => b.mount.length - a.mount.length)[0];
        const key = match ? `${match.fs}|${match.mount}` : '';
        if (match && !seen.has(key)) {
          seen.add(key);
          rows.push(match);
        }
      }
    }
    const exitCode = errors.length > 0 ? 1 : 0;
    const stderr = errors.join('\n');

    // Sin filas válidas no hay tabla: solo los errores por stderr.
    if (rows.length === 0) return { stdout: '', stderr, exitCode };

    if (inodes) {
      const columns: ColumnSpec[] = [
        { header: 'S.archivos' }, { header: 'Tipo' }, { header: 'Inodos', align: 'right' },
        { header: 'IUsados', align: 'right' }, { header: 'IDispo', align: 'right' },
        { header: 'IUs%', align: 'right' }, { header: 'Montado en' },
      ];
      const data = rows.map((r) => {
        const used = Math.round(r.inodes * (r.usePct / 100) * 0.1);
        const free = r.inodes - used;
        const pct = r.inodes ? Math.round((used / r.inodes) * 100) : 0;
        return [r.fs, r.type, r.inodes, used, free, `${pct}%`, r.mount];
      });
      return { stdout: formatTable(columns, data) + '\n', stderr, exitCode };
    }

    const columns: ColumnSpec[] = [
      { header: 'S.archivos' }, { header: 'Tipo' }, { header: '1K-bloques', align: 'right' },
      { header: 'Usados', align: 'right' }, { header: 'Disponibles', align: 'right' },
      { header: 'Uso%', align: 'right' }, { header: 'Montado en' },
    ];
    const conv = (kb: number): string => {
      if (mega) return String(Math.round(kb / 1024));
      if (human) return fmtHuman(kb);
      return String(kb);
    };
    const data = rows.map((r) => [r.fs, r.type, conv(r.kb), conv(r.used), conv(r.avail), `${r.usePct}%`, r.mount]);
    return { stdout: formatTable(columns, data) + '\n', stderr, exitCode };
  },
};
