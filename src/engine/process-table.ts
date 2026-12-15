import { createInitialProcesses, type ProcRow } from '../data/processes';
import { useTerminalStore } from '../store/useTerminalStore';

export type { ProcRow };

/**
 * Tabla de procesos del simulador como estado de sesión (F5):
 * ps/top/kill/renice/nice/jobs/bg/fg leen y mutan esta única lista
 * (store.processes). PROCESS_ROWS queda como fallback/default inicial.
 */
export const PROCESS_ROWS: ProcRow[] = createInitialProcesses();

export function currentProcesses(): ProcRow[] {
  return useTerminalStore.getState().processes ?? PROCESS_ROWS;
}

export function saveProcesses(next: ProcRow[]): void {
  useTerminalStore.getState().updateSession({ processes: next });
}
