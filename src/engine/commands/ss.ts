import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { currentProcesses } from '../process-table';
import { formatTable } from '../table';

interface SockRow {
  proto: 'tcp' | 'udp';
  state: string;
  recv: number;
  send: number;
  local: string;
  peer: string;
  procName?: string;
  pid?: number;
}

// Sockets del sistema simulado. Las filas con pid se ocultan si ese proceso
// ya no existe en la tabla de sesión (p. ej. después de `kill 812`).
const SOCK_ROWS: SockRow[] = [
  { proto: 'tcp', state: 'LISTEN', recv: 0, send: 4096, local: '0.0.0.0:22', peer: '0.0.0.0:*', procName: 'sshd', pid: 812 },
  { proto: 'tcp', state: 'LISTEN', recv: 0, send: 4096, local: '127.0.0.1:631', peer: '0.0.0.0:*' },
  { proto: 'udp', state: 'UNCONN', recv: 0, send: 0, local: '127.0.0.53:53', peer: '0.0.0.0:*' },
  { proto: 'tcp', state: 'ESTAB', recv: 0, send: 0, local: '192.168.0.10:51234', peer: '192.168.0.5:22', procName: 'sshd', pid: 812 },
];

const SERVICE_NAMES: Record<string, string> = { '22': 'ssh', '53': 'domain', '631': 'ipp' };

function serviceName(addr: string): string {
  return addr.replace(/:(\d+)$/, (_m, port: string) => `:${SERVICE_NAMES[port] ?? port}`);
}

export const ssCmd: CommandHandler = {
  name: 'ss',
  execute: (_args, flags) => {
    const store = useTerminalStore.getState();
    const procs = currentProcesses();
    const byPid = new Map(procs.map((p) => [p.pid, p]));

    const tcpOnly = flags.includes('-t');
    const udpOnly = flags.includes('-u');
    const listeningOnly = flags.includes('-l');
    const numeric = flags.includes('-n');
    const showProcess = flags.includes('-p');

    const rows = SOCK_ROWS.filter((r) => {
      if (r.pid !== undefined && !byPid.has(r.pid)) return false;
      if (tcpOnly && r.proto !== 'tcp') return false;
      if (udpOnly && r.proto !== 'udp') return false;
      if (listeningOnly && r.state !== 'LISTEN' && r.state !== 'UNCONN') return false;
      return true;
    });

    const cells = rows.map((r) => {
      let procCell = '';
      if (showProcess && r.pid !== undefined && r.procName) {
        const owner = byPid.get(r.pid)?.user;
        // Como el ss real: sin root solo se ven los procesos propios.
        if (store.user === 'root' || owner === store.user) {
          procCell = `users:(("${r.procName}",pid=${r.pid},fd=3))`;
        }
      }
      const local = numeric ? r.local : serviceName(r.local);
      const peer = numeric ? r.peer : serviceName(r.peer);
      return showProcess
        ? [r.state, r.recv, r.send, local, peer, procCell]
        : [r.state, r.recv, r.send, local, peer];
    });

    const columns = [
      { header: 'State' },
      { header: 'Recv-Q', align: 'right' as const },
      { header: 'Send-Q', align: 'right' as const },
      { header: 'Local Address:Port' },
      { header: 'Peer Address:Port' },
      ...(showProcess ? [{ header: 'Process' }] : []),
    ];

    return { stdout: formatTable(columns, cells) + '\n', stderr: '', exitCode: 0 };
  },
};
