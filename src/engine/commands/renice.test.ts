import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('renice', () => {
  it('changes priority with positive ni', () => {
    const r = executeCommand('renice 5 2401');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('2401 (process ID) old priority 0, new priority 5\n');
  });

  it('accepts negative ni as argument', () => {
    const r = executeCommand('renice -20 2401');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('new priority -20');
  });

  it('normalizes leading plus', () => {
    const r = executeCommand('renice +2 2401');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('new priority 2');
  });

  it('rejects ni out of range', () => {
    const r = executeCommand('renice 20 2401');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('fuera de rango');
  });

  it('rejects invalid pid', () => {
    const r = executeCommand('renice 5 abc');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('PID inválido');
  });

  it('rejects missing pid', () => {
    const r = executeCommand('renice 5');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('PID inválido');
  });
});
