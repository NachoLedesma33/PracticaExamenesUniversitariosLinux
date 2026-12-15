import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';

interface Row { fs: string; type: string; kb: number; used: number; avail: number; usePct: number; mount: string; inodes: number }

const ROWS: Row[] = [
  { fs: '/dev/sda1', type: 'ext4', kb: 10240000, used: 4718592, avail: 5013504, usePct: 49, mount: '/', inodes: 6553600 },
  { fs: '/dev/sda2', type: 'ext4', kb: 471859200, used: 209715200, avail: 238144000, usePct: 47, mount: '/home', inodes: 30146560 },
  { fs: 'tmpfs', type: 'tmpfs', kb: 8192000, used: 2408448, avail: 5783552, usePct: 30, mount: '/tmp', inodes: 2048000 },
];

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

    let rows = [...ROWS];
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
        const match = ROWS.filter((r) => resolved === r.mount || resolved.startsWith(r.mount === '/' ? '/' : r.mount + '/'))
          .sort((a, b) => b.mount.length - a.mount.length)[0];
        if (match && !seen.has(match.fs)) {
          seen.add(match.fs);
          rows.push(match);
        }
      }
    }
    const exitCode = errors.length > 0 ? 1 : 0;
    const stderr = errors.join('\n');

    // Sin filas válidas no hay tabla: solo los errores por stderr.
    if (rows.length === 0) return { stdout: '', stderr, exitCode };

    if (inodes) {
      const header = 'S.archivos    Tipo        Inodos  IUsados  IDispo   IUs%  Montado en';
      const lines = rows.map((r) => {
        const used = Math.round(r.inodes * (r.usePct / 100) * 0.1);
        const free = r.inodes - used;
        return `${r.fs.padEnd(12)} ${r.type.padEnd(11)} ${String(r.inodes).padStart(8)} ${String(used).padStart(7)} ${String(free).padStart(7)} ${String(Math.round((used / r.inodes) * 100)).padStart(3)}%  ${r.mount}`;
      });
      return { stdout: [header, ...lines].join('\n') + '\n', stderr, exitCode };
    }

    const header = 'S.archivos     Tipo      1K-bloques   Usados  Disponibles  Uso%  Montado en';
    const conv = (kb: number): string => {
      if (mega) return String(Math.round(kb / 1024));
      if (human) return fmtHuman(kb);
      return String(kb);
    };
    const lines = rows.map((r) =>
      `${r.fs.padEnd(13)} ${r.type.padEnd(9)} ${conv(r.kb).padStart(10)} ${conv(r.used).padStart(8)} ${conv(r.avail).padStart(11)}   ${r.usePct}%  ${r.mount}`);
    return { stdout: [header, ...lines].join('\n') + '\n', stderr, exitCode };
  },
};
