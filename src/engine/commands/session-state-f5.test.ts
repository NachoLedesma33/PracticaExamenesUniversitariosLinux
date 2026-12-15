import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

const HOME = '/home/usuario';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd(HOME);
});

function psLine(pid: number): string {
  const r = executeCommand('ps aux');
  return r.stdout.split('\n').find((l) => l.split(/\s+/).includes(String(pid))) ?? '';
}

describe('F5 procesos: tabla de sesión compartida', () => {
  it('kill -9 baja el proceso: ps ya no lo muestra y re-kill da No such process', () => {
    expect(executeCommand('kill -9 2401').exitCode).toBe(0);
    expect(psLine(2401)).toBe('');
    const again = executeCommand('kill 2401');
    expect(again.exitCode).toBe(1);
    expect(again.stderr).toContain('No such process');
  });

  it('kill -15 también baja el proceso (top -p ya no lo encuentra)', () => {
    expect(executeCommand('kill -15 2401').exitCode).toBe(0);
    const t = executeCommand('top -p 2401');
    expect(t.exitCode).toBe(1);
    expect(t.stderr).toContain('no encontrado');
  });

  it('SIGSTOP/SIGCONT cambian el STAT visible en ps', () => {
    expect(executeCommand('kill -19 2401').exitCode).toBe(0);
    expect(psLine(2401)).toContain(' T ');
    expect(executeCommand('kill -18 2401').exitCode).toBe(0);
    expect(psLine(2401)).toContain(' S ');
    expect(psLine(2401)).not.toContain(' T ');
  });

  it('renice actualiza NI: visible en ps -l (PRI=80+NI) y top', () => {
    const r = executeCommand('renice 5 1234');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('1234 (process ID) old priority 0, new priority 5\n');
    const pl = executeCommand('ps -l').stdout.split('\n').find((l) => l.split(/\s+/).includes('1234')) ?? '';
    expect(pl).toMatch(/85\s+5\b/);
    const tp = executeCommand('top -p 1234');
    expect(tp.exitCode).toBe(0);
    expect(tp.stdout).toMatch(/20\s+5\b/);
  });

  it('renice a PID inexistente: exit 1, sin stdout de éxito', () => {
    const r = executeCommand('renice 5 99999');
    expect(r.exitCode).toBe(1);
    expect(r.stdout).toBe('');
    expect(r.stderr).toContain('No such process');
  });

  it('nice lanza un proceso real en la tabla: aparece en ps y se puede matar', () => {
    expect(executeCommand('nice -n 7 ./programa').exitCode).toBe(0);
    const line = executeCommand('ps aux').stdout.split('\n').find((l) => l.includes('./programa')) ?? '';
    expect(line).not.toBe('');
    const pid = line.split(/\s+/)[1];
    expect(executeCommand(`kill -9 ${pid}`).exitCode).toBe(0);
    expect(executeCommand('ps aux').stdout).not.toContain('./programa');
  });

  it('jobs/bg/fg operan sobre el proceso 456 de la tabla', () => {
    expect(executeCommand('jobs -l').stdout).toContain('456');
    expect(psLine(456)).toContain('find');
    expect(executeCommand('bg %1').exitCode).toBe(0);
    // tras bg ya no está stopped: jobs no lo lista como Stopped
    expect(executeCommand('jobs').stdout).not.toContain('Stopped');
  });

  it('fg saca el job de la lista de stopped', () => {
    const r = executeCommand('fg %1');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('find / -name *.txt\n');
    expect(executeCommand('jobs').stdout).toBe('');
  });
});

describe('F5 montajes: df lee la misma fuente que mount/umount', () => {
  it('umount /tmp: df ya no lista tmpfs y df /tmp cae al fs raíz', () => {
    expect(executeCommand('umount /tmp').exitCode).toBe(0);
    expect(executeCommand('df').stdout).not.toContain('tmpfs');
    const r = executeCommand('df /tmp');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('/dev/sda1');
  });

  it('mount tmpfs nuevo: df del punto de montaje muestra el nuevo fs (más específico)', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/mntprueba`);
    expect(executeCommand('mount tmpfs /home/usuario/mntprueba').exitCode).toBe(0);
    const r = executeCommand('df /home/usuario/mntprueba');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('tmpfs');
    expect(r.stdout).toContain('/mntprueba');
    expect(r.stdout).not.toContain('/dev/sda2');
  });

  it('resetFS restaura mounts, procesos, sessions y atJobs', () => {
    expect(executeCommand('umount /tmp').exitCode).toBe(0);
    expect(executeCommand('kill -9 2401').exitCode).toBe(0);
    const store = useTerminalStore.getState();
    store.updateSession({ sessions: [], atJobs: [] });

    store.resetFS();

    expect(executeCommand('mount').stdout).toContain('on /tmp');
    expect(psLine(2401)).toContain('vim');
    expect(executeCommand('df').stdout).toContain('tmpfs');
    expect(store.sessions.length).toBe(2);
    expect(store.atJobs.length).toBe(1);
  });
});
