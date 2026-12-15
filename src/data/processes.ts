export interface ProcRow {
  user: string;
  pid: number;
  ppid: number;
  tty: string;
  time: string;
  cmd: string;
  stat: string;
  cpu: string;
  mem: string;
  stime: string;
  uid: number;
  nice: number;
}

const INITIAL_PROCESSES: ProcRow[] = [
  { user: 'root', pid: 1, ppid: 0, tty: '?', time: '00:00:05', cmd: 'init', stat: 'Ss', cpu: '0.0', mem: '0.1', stime: 'Jun09', uid: 0, nice: 0 },
  { user: 'usuario', pid: 456, ppid: 1234, tty: 'pts/0', time: '00:00:00', cmd: 'find / -name *.txt', stat: 'T', cpu: '0.0', mem: '0.1', stime: 'Jun09', uid: 1000, nice: 0 },
  { user: 'root', pid: 812, ppid: 1, tty: '?', time: '00:00:02', cmd: 'sshd', stat: 'Ss', cpu: '0.0', mem: '0.2', stime: 'Jun09', uid: 0, nice: 0 },
  { user: 'root', pid: 900, ppid: 1, tty: '?', time: '00:00:01', cmd: 'cron', stat: 'Ss', cpu: '0.0', mem: '0.1', stime: 'Jun09', uid: 0, nice: 0 },
  { user: 'usuario', pid: 1234, ppid: 1, tty: 'pts/0', time: '00:00:01', cmd: 'bash', stat: 'S', cpu: '0.0', mem: '0.7', stime: 'Jun09', uid: 1000, nice: 0 },
  { user: 'usuario', pid: 2345, ppid: 1234, tty: 'pts/0', time: '00:00:00', cmd: 'ps', stat: 'R', cpu: '0.0', mem: '0.3', stime: 'Jun09', uid: 1000, nice: 0 },
  { user: 'usuario', pid: 2401, ppid: 1234, tty: 'pts/0', time: '00:00:00', cmd: 'vim', stat: 'S', cpu: '0.1', mem: '1.2', stime: 'Jun09', uid: 1000, nice: 0 },
  { user: 'alumno20', pid: 3100, ppid: 1, tty: 'pts/1', time: '00:00:01', cmd: 'bash', stat: 'S', cpu: '0.0', mem: '0.6', stime: 'Jun09', uid: 1001, nice: 0 },
];

/** Copia fresca de la tabla inicial de procesos (estado de sesión, F5). */
export function createInitialProcesses(): ProcRow[] {
  return INITIAL_PROCESSES.map((p) => ({ ...p }));
}
