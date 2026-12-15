import type { StateCreator } from 'zustand';
import { createInitialProcesses, type ProcRow } from '../../data/processes';

export interface SessionUser {
  user: string;
  tty: string;
  loginAt: string;
  host: string;
}

export interface MountEntry {
  source: string;
  target: string;
  type: string;
  options: string;
}

export interface PrintJob {
  id: number;
  printer: string;
  file: string;
  user: string;
  submittedAt: number;
}

export interface AtJob {
  id: number;
  time: string;
  cmd: string;
  user: string;
}

export interface ConfirmState {
  command: string;
  prompts: string[];
  /** true si el comando se lanzó con sudo (elevar de nuevo al re-ejecutar). */
  elevated?: boolean;
}

export interface SwapEntry {
  name: string;
  display: string;
  type: string;
  sizeKiB: number;
}

export interface SwapSignature {
  path: string;
  sizeKiB: number;
}

/** Registro de un formateo con mke2fs (formatear no monta). */
export interface FormattedDevice {
  device: string;
  type: string;
}

export const DEFAULT_ACTIVE_SWAPS: SwapEntry[] = [
  { name: '/dev/sda3', display: '/dev/sda3', type: 'partition', sizeKiB: 2 * 1024 * 1024 },
];

export interface SessionData {
  umask: string;
  shellVars: Record<string, string>;
  lastExitCode: number;
  lastSyncAt: number | null;
  effectiveGroup: string;
  sessions: SessionUser[];
  scheduledShutdown: string | null;
  mounts: MountEntry[];
  swaps: SwapEntry[];
  swapSignatures: SwapSignature[];
  formattedDevices: FormattedDevice[];
  processes: ProcRow[];
  printQueue: PrintJob[];
  mailboxes: Record<string, string>;
  messagesLog: string[];
  /** Fase 3: unidades habilitadas (systemctl enable/disable), por nombre completo. */
  servicesEnabled: Record<string, boolean>;
  /** Fase 3: entradas del journal escritas en sesión (acciones de systemctl). */
  journalLog: string[];
  /** Fase 4: alias de la shell viva (`alias ll='ls -la'`), por nombre. */
  shellAliases: Record<string, string>;
  /** Fase 4: true cuando ~/.bashrc ya se aplicó en esta sesión. */
  shellInitDone: boolean;
  /** Fase 4: traza activa de la shell interactiva (`set -x`). */
  xtrace: boolean;
  mesgEnabled: boolean;
  atJobs: AtJob[];
  pendingConfirm: ConfirmState | null;
}

export const createDefaultSessions = (): SessionUser[] => [
  { user: 'usuario', tty: 'pts/0', loginAt: '2026-06-09 09:00', host: 'sopractica' },
  { user: 'alumno20', tty: 'pts/1', loginAt: '2026-06-09 09:05', host: 'sopractica' },
];

export const createDefaultAtJobs = (): AtJob[] => [
  { id: 1, time: 'Wed Jun 10 14:30:00 2026', cmd: 'ps', user: 'usuario' },
];

export const DEFAULT_MOUNTS: MountEntry[] = [
  { source: '/dev/sda1', target: '/', type: 'ext4', options: 'rw' },
  { source: '/dev/sda2', target: '/home', type: 'ext4', options: 'rw' },
  { source: 'tmpfs', target: '/tmp', type: 'tmpfs', options: 'rw,nosuid,nodev' },
  { source: 'proc', target: '/proc', type: 'proc', options: 'rw,nosuid,nodev,noexec' },
  { source: 'sysfs', target: '/sys', type: 'sysfs', options: 'rw,nosuid,nodev,noexec' },
  { source: '/dev/sdc1', target: '/media/KINGSTON', type: 'vfat', options: 'rw,user,noauto' },
];

export interface SessionSlice extends SessionData {
  cwd: string;
  user: string;
  hostname: string;
  previousCwd: string | null;
  pendingInput: string | null;
  setCwd: (cwd: string) => void;
  setUser: (user: string) => void;
  setPendingInput: (input: string | null) => void;
  updateSession: (patch: Partial<SessionData>) => void;
  setShellVar: (name: string, value: string) => void;
  setLastExitCode: (code: number) => void;
}

const initialData: SessionData = {
  umask: '0022',
  shellVars: {},
  lastExitCode: 0,
  lastSyncAt: null,
  effectiveGroup: 'usuarios',
  sessions: createDefaultSessions(),
  scheduledShutdown: null,
  mounts: DEFAULT_MOUNTS,
  swaps: DEFAULT_ACTIVE_SWAPS.map((s) => ({ ...s })),
  swapSignatures: [],
  formattedDevices: [],
  processes: createInitialProcesses(),
  printQueue: [],
  mailboxes: {},
  messagesLog: [],
  servicesEnabled: { 'sshd.service': true, 'cron.service': true, 'systemd.service': true },
  journalLog: [],
  shellAliases: {},
  shellInitDone: false,
  xtrace: false,
  mesgEnabled: true,
  atJobs: createDefaultAtJobs(),
  pendingConfirm: null,
};

export const createSessionSlice: StateCreator<SessionSlice> = (set) => ({
  ...initialData,
  cwd: '/home/usuario',
  user: 'usuario',
  hostname: 'sopractica',
  previousCwd: null,
  pendingInput: null,

  setCwd: (cwd: string) =>
    set((state) => ({ previousCwd: state.cwd, cwd })),

  setUser: (user: string) => set({ user }),

  setPendingInput: (input: string | null) => set({ pendingInput: input }),

  updateSession: (patch: Partial<SessionData>) => set(patch),

  setShellVar: (name: string, value: string) =>
    set((state) => ({ shellVars: { ...state.shellVars, [name]: value } })),

  setLastExitCode: (code: number) => set({ lastExitCode: code }),
});
