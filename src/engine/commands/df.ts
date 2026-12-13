import type { CommandHandler } from '../../types';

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
    const human = flags.includes('-h') || flags.includes('--human-readable');
    const mega = flags.includes('-m');
    const kilo = flags.includes('-k');
    const inodes = flags.includes('-i');
    void kilo;

    let rows = [...ROWS];
    const pathArg = args.find((a) => a.startsWith('/'));
    if (pathArg) {
      rows = rows.filter((r) => pathArg === r.mount || pathArg.startsWith(r.mount + '/') || r.mount === '/');
      // quedarse con el montaje más específico
      const specific = rows.filter((r) => pathArg.startsWith(r.mount + '/') || pathArg === r.mount);
      if (specific.length > 0) rows = [specific.sort((a, b) => b.mount.length - a.mount.length)[0]];
      else rows = rows.filter((r) => r.mount === '/');
    }

    if (inodes) {
      const header = 'S.archivos    Tipo        Inodos  IUsados  IDispo   IUs%  Montado en';
      const lines = rows.map((r) => {
        const used = Math.round(r.inodes * (r.usePct / 100) * 0.1);
        const free = r.inodes - used;
        return `${r.fs.padEnd(12)} ${r.type.padEnd(11)} ${String(r.inodes).padStart(8)} ${String(used).padStart(7)} ${String(free).padStart(7)} ${String(Math.round((used / r.inodes) * 100)).padStart(3)}%  ${r.mount}`;
      });
      return { stdout: [header, ...lines].join('\n') + '\n', stderr: '', exitCode: 0 };
    }

    const header = 'S.archivos     Tipo      1K-bloques   Usados  Disponibles  Uso%  Montado en';
    const conv = (kb: number): string => {
      if (mega) return String(Math.round(kb / 1024));
      if (human) return fmtHuman(kb);
      return String(kb);
    };
    const lines = rows.map((r) =>
      `${r.fs.padEnd(13)} ${r.type.padEnd(9)} ${conv(r.kb).padStart(10)} ${conv(r.used).padStart(8)} ${conv(r.avail).padStart(11)}   ${r.usePct}%  ${r.mount}`);
    return { stdout: [header, ...lines].join('\n') + '\n', stderr: '', exitCode: 0 };
  },
};
