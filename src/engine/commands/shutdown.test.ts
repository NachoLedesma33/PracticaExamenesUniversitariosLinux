import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('shutdown', () => {
  it('-c sin apagado programado: exit 1', () => {
    const r = executeCommand('shutdown -c');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('no hay apagado programado');
  });

  it('now programa apagado inmediato y queda en sesión', () => {
    const r = executeCommand('shutdown now');
    expect(r.exitCode).toBe(0);
    expect(r.stderr).toContain('Apagado inmediato programado.');
    expect(useTerminalStore.getState().scheduledShutdown).toBe('shutdown now');
  });

  it('-c cancela el apagado programado', () => {
    executeCommand('shutdown now');
    const r = executeCommand('shutdown -c');
    expect(r.exitCode).toBe(0);
    expect(r.stderr).toContain('Cancelled scheduled shutdown.');
    expect(useTerminalStore.getState().scheduledShutdown).toBeNull();
  });

  it('-r +10 programa reinicio en 10 minutos', () => {
    const r = executeCommand('shutdown -r +10');
    expect(r.exitCode).toBe(0);
    expect(r.stderr).toContain('Reinicio programado para +10.');
    expect(useTerminalStore.getState().scheduledShutdown).toBe('reboot +10');
  });

  it('acepta hora HH:MM y mensaje wall', () => {
    const r = executeCommand('shutdown 23:30 cierre por mantenimiento');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('cierre por mantenimiento');
    expect(useTerminalStore.getState().scheduledShutdown).toContain('23:30');
    expect(useTerminalStore.getState().scheduledShutdown).toContain('cierre por mantenimiento');
  });
});
