import { currentProcesses, saveProcesses, type ProcRow } from './process-table';
import { useTerminalStore, type StoreType } from '../store/useTerminalStore';

/**
 * Fase 3 — Servicios del simulador (systemd).
 * Cada unidad con proceso vive/desaparece de la tabla de procesos de sesión:
 * `systemctl start/stop` muta esa tabla, así `ps`, `pstree` y `ss` quedan
 * coherentes con el estado del servicio (p. ej. parar sshd apaga el :22).
 */
export interface ServiceDef {
  unit: string;
  description: string;
  procCmd: string;
  pid: number;
  user: string;
  /** plantilla para (re)crear su ProcRow al arrancarlo */
  spawn: Omit<ProcRow, 'pid' | 'ppid' | 'cmd' | 'user' | 'uid'>;
  memoryLabel: string;
  execPath: string;
}

const baseSpawn = (over: Partial<Omit<ProcRow, 'pid' | 'ppid' | 'cmd' | 'user' | 'uid'>> = {}): ServiceDef['spawn'] => ({
  tty: '?', time: '00:00:00', stat: 'Ss', cpu: '0.0', mem: '0.1', stime: '09:05', nice: 0, ...over,
});

export const SERVICES: ServiceDef[] = [
  {
    unit: 'systemd.service', description: 'Systemd', procCmd: 'init', pid: 1, user: 'root',
    spawn: baseSpawn(), memoryLabel: '1.8M', execPath: '/sbin/init',
  },
  {
    unit: 'sshd.service', description: 'OpenBSD Secure Shell server', procCmd: 'sshd', pid: 812, user: 'root',
    spawn: baseSpawn({ mem: '0.2' }), memoryLabel: '2.1M', execPath: '/usr/sbin/sshd',
  },
  {
    unit: 'cron.service', description: 'Regular background program processing deferred jobs', procCmd: 'cron', pid: 900, user: 'root',
    spawn: baseSpawn(), memoryLabel: '1.4M', execPath: '/usr/sbin/cron',
  },
  {
    unit: 'bluetooth.service', description: 'Bluetooth service', procCmd: 'bluetoothd', pid: 2130, user: 'root',
    spawn: baseSpawn({ mem: '0.3' }), memoryLabel: '2.6M', execPath: '/usr/lib/bluetooth/bluetoothd',
  },
  {
    unit: 'apt-daily.service', description: 'Daily apt download activities', procCmd: 'apt-get', pid: 2200, user: 'root',
    spawn: baseSpawn({ stat: 'S', mem: '0.4' }), memoryLabel: '4.0M', execPath: '/usr/bin/apt-get',
  },
];

/** Unidades objetivo (targets) que siempre figuran activas en list-units. */
export const TARGETS: { unit: string; description: string }[] = [
  { unit: 'multi-user.target', description: 'Multi-User System' },
  { unit: 'graphical.target', description: 'Graphical Interface' },
];

/** 'sshd' | 'sshd.service' -> 'sshd.service' */
export function normalizeUnit(name: string): string {
  return name.includes('.') ? name : `${name}.service`;
}

export function findService(unit: string): ServiceDef | null {
  return SERVICES.find((s) => s.unit === unit) ?? null;
}

export function isServiceActive(def: ServiceDef): boolean {
  return currentProcesses().some((p) => p.pid === def.pid);
}

export function isServiceEnabled(store: StoreType, unit: string): boolean {
  return store.servicesEnabled?.[unit] ?? false;
}

/** Timestamp fijo del entorno simulado para las entradas nuevas del journal. */
export function journalStamp(): string {
  const n = useTerminalStore.getState().journalLog?.length ?? 0;
  const sec = String(15 + (n % 40)).padStart(2, '0');
  return `Jun 09 09:12:${sec} sopractica`;
}

export function appendJournal(source: string, message: string): void {
  const store = useTerminalStore.getState();
  const line = `${journalStamp()} ${source}: ${message}`;
  store.updateSession?.({ journalLog: [...(store.journalLog ?? []), line] });
}

/** Arranca el servicio: inserta su ProcRow si no está. Devuelve true si cambió. */
export function startServiceProcess(def: ServiceDef): boolean {
  const procs = currentProcesses();
  if (procs.some((p) => p.pid === def.pid)) return false;
  const row: ProcRow = {
    ...def.spawn, user: def.user, pid: def.pid, ppid: 1, cmd: def.procCmd,
    uid: def.user === 'root' ? 0 : 1000,
  };
  saveProcesses([...procs, row].sort((a, b) => a.pid - b.pid));
  return true;
}

/** Para el servicio: quita su ProcRow si está. Devuelve true si cambió. */
export function stopServiceProcess(def: ServiceDef): boolean {
  const procs = currentProcesses();
  if (!procs.some((p) => p.pid === def.pid)) return false;
  saveProcesses(procs.filter((p) => p.pid !== def.pid));
  return true;
}
