import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { formatTable } from '../table';

const KERNEL_RELEASE = '6.8.0-simulador';
const KERNEL_VERSION = '#1 SMP PREEMPT_DYNAMIC';
const MACHINE = 'x86_64';

/** `hostname`: imprime el nombre del host (o lo cambia, solo root). */
export const hostnameCmd: CommandHandler = {
  name: 'hostname',
  execute: (args, flags = []) => {
    const store = useTerminalStore.getState();
    const name = store.hostname || 'sopractica';
    if (args.length > 0) {
      if (store.user !== 'root') {
        return {
          stdout: '',
          stderr: `hostname: operación no permitida (cambiar el nombre requiere root: sudo hostname ${args[0]})`,
          exitCode: 1,
        };
      }
      useTerminalStore.setState({ hostname: args[0]! });
      return { stdout: '', stderr: '', exitCode: 0 };
    }
    if (flags.includes('-d') || flags.includes('--domain') || flags.includes('-y')) {
      const idx = name.indexOf('.');
      return { stdout: (idx >= 0 ? name.slice(idx + 1) : '') + '\n', stderr: '', exitCode: 0 };
    }
    void flags;
    return { stdout: name + '\n', stderr: '', exitCode: 0 };
  },
};

/** `uname`: -a muestra todo; sin flags, solo el kernel (`Linux`). */
export const unameCmd: CommandHandler = {
  name: 'uname',
  execute: (_args, flags = []) => {
    const store = useTerminalStore.getState();
    const fields: Record<string, string> = {
      s: 'Linux',
      n: store.hostname || 'sopractica',
      r: KERNEL_RELEASE,
      v: KERNEL_VERSION,
      m: MACHINE,
      p: MACHINE,
      i: MACHINE,
      o: 'GNU/Linux',
    };
    const longToShort: Record<string, string> = {
      '--kernel-name': 's',
      '--nodename': 'n',
      '--kernel-release': 'r',
      '--kernel-version': 'v',
      '--machine': 'm',
      '--processor': 'p',
      '--hardware-platform': 'i',
      '--operating-system': 'o',
    };
    const all = flags.includes('-a') || flags.includes('--all');
    const order = ['s', 'n', 'r', 'v', 'm', 'p', 'i', 'o'];
    let selected: string[];
    if (all) {
      selected = order;
    } else {
      selected = [];
      for (const f of flags) {
        if (f.startsWith('-') && !f.startsWith('--') && f.length === 2) {
          const ch = f[1]!;
          if (order.includes(ch) && !selected.includes(ch)) selected.push(ch);
        } else if (longToShort[f]) {
          const ch = longToShort[f]!;
          if (!selected.includes(ch)) selected.push(ch);
        }
      }
      selected.sort((a, b) => order.indexOf(a) - order.indexOf(b));
      if (selected.length === 0) selected = ['s'];
    }
    return { stdout: selected.map((k) => fields[k]).join(' ') + '\n', stderr: '', exitCode: 0 };
  },
};

interface DiskInfo {
  name: string;
  size: string;
  sizeBytes: number;
  majMin: string;
  rm: number;
  children: { name: string; size: string; sizeBytes: number; majMin: string }[];
}

const DISKS: DiskInfo[] = [
  {
    name: 'sda', size: '100G', sizeBytes: 107374182400, majMin: '8:0', rm: 0,
    children: [
      { name: 'sda1', size: '95G', sizeBytes: 102005473280, majMin: '8:1' },
      { name: 'sda2', size: '5G', sizeBytes: 5368709120, majMin: '8:2' },
    ],
  },
  {
    name: 'sdb', size: '50G', sizeBytes: 53687091200, majMin: '8:16', rm: 0,
    children: [{ name: 'sdb1', size: '50G', sizeBytes: 53687091200, majMin: '8:17' }],
  },
  {
    name: 'sdc', size: '29.8G', sizeBytes: 31997570867, majMin: '8:32', rm: 1,
    children: [{ name: 'sdc1', size: '29.8G', sizeBytes: 31997570867, majMin: '8:33' }],
  },
];

/** `lsblk`: dispositivos de bloque del simulador (coherente con /dev y mount). */
export const lsblkCmd: CommandHandler = {
  name: 'lsblk',
  execute: (args, flags = []) => {
    const store = useTerminalStore.getState();
    const mounts = store.mounts ?? [];
    const mountOf = (dev: string): { target: string; type: string } | undefined => {
      const m = mounts.find((x) => x.source === `/dev/${dev}`);
      return m ? { target: m.target, type: m.type } : undefined;
    };
    const paths = flags.includes('-p') || flags.includes('--paths');
    const listMode = flags.includes('-l') || flags.includes('--list');
    const noChildren = flags.includes('-d') || flags.includes('--nodeps');
    const bytes = flags.includes('-b') || flags.includes('--bytes');
    const fsUsage = flags.includes('-f') || flags.includes('--fs-usage');
    void flags;

    let disks = DISKS;
    if (args.length > 0) {
      const want = args[0]!.replace(/^\/dev\//, '');
      disks = DISKS.filter(
        (d) => d.name === want || d.children.some((c) => c.name === want),
      );
      if (disks.length === 0) {
        return {
          stdout: '',
          stderr: `lsblk: ${args[0]}: no es un dispositivo de bloque conocido (probá: lsblk)`,
          exitCode: 1,
        };
      }
    }

    interface Row { name: string; size: string; majMin: string; rm: number; type: string; mount: string; fstype: string }
    const rows: Row[] = [];
    for (const d of disks) {
      rows.push({ name: d.name, size: bytes ? String(d.sizeBytes) : d.size, majMin: d.majMin, rm: d.rm, type: 'disk', mount: '', fstype: '' });
      if (!noChildren) {
        d.children.forEach((c, idx) => {
          const m = mountOf(c.name);
          const prefix = listMode ? '' : idx === d.children.length - 1 ? '└─' : '├─';
          rows.push({
            name: prefix + c.name,
            size: bytes ? String(c.sizeBytes) : c.size,
            majMin: c.majMin,
            rm: 0,
            type: 'part',
            mount: m?.target ?? '',
            fstype: m?.type ?? '',
          });
        });
      }
    }

    const showName = (n: string): string => (paths ? `/dev/${n.replace(/^[├└]─/, '')}` : n);
    if (fsUsage) {
      const columns = [
        { header: 'NAME' }, { header: 'FSTYPE' }, { header: 'FSVER' },
        { header: 'LABEL' }, { header: 'UUID' }, { header: 'FSAVAIL' }, { header: 'MOUNTPOINTS' },
      ];
      const data = rows.map((r) => [showName(r.name), r.fstype || '-', '-', '-', '-', '-', r.mount]);
      return { stdout: formatTable(columns, data) + '\n', stderr: '', exitCode: 0 };
    }
    const columns = [
      { header: 'NAME' }, { header: 'MAJ:MIN' }, { header: 'RM', align: 'right' as const },
      { header: 'SIZE', align: 'right' as const }, { header: 'RO', align: 'right' as const },
      { header: 'TYPE' }, { header: 'MOUNTPOINTS' },
    ];
    const data = rows.map((r) => [showName(r.name), r.majMin, r.rm, r.size, 0, r.type, r.mount]);
    return { stdout: formatTable(columns, data) + '\n', stderr: '', exitCode: 0 };
  },
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function shortDateTime(isoLike: string): string {
  const d = new Date(isoLike.length === 16 ? `${isoLike}:00` : isoLike);
  if (Number.isNaN(d.getTime())) return isoLike;
  const day = String(d.getDate()).padStart(2, ' ');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${WEEKDAYS[d.getDay()]} ${MONTHS[d.getMonth()]} ${day} ${hh}:${mm}:${ss} ${d.getFullYear()}`;
}

/** `last`: últimas sesiones desde el registro (sesiones actuales = todavía activas). */
export const lastCmd: CommandHandler = {
  name: 'last',
  execute: (args, flags = []) => {
    const store = useTerminalStore.getState();
    const sessions = store.sessions ?? [];

    let rest = [...args];
    let limit: number | undefined;
    const attached = flags.find((f) => /^-n\d+$/.test(f) || /^-\d+$/.test(f));
    if (attached) {
      limit = parseInt(attached.replace(/^-n?/, ''), 10);
    } else if ((flags.includes('-n') || flags.includes('--number')) && rest.length > 0 && /^\d+$/.test(rest[0]!)) {
      limit = parseInt(rest[0]!, 10);
      rest = rest.slice(1);
    }

    let shown = [...sessions].reverse();
    if (rest.length > 0) shown = shown.filter((s) => rest.includes(s.user));
    if (limit !== undefined) shown = shown.slice(0, limit);

    const columns = [
      { header: 'USUARIO' }, { header: 'TTY' }, { header: 'HOST' },
      { header: 'INICIO' }, { header: 'FIN' },
    ];
    const data = shown.map((s) => [s.user, s.tty, s.host ?? '-', s.loginAt, 'todavía activo']);
    const table = sessions.length > 0 ? formatTable(columns, data) : '';
    const earliest = sessions[0];
    const footer = earliest ? `\nwtmp begins ${shortDateTime(earliest.loginAt)}` : '';
    return { stdout: (table ? table + '\n' : '') + footer + (footer ? '\n' : ''), stderr: '', exitCode: 0 };
  },
};
