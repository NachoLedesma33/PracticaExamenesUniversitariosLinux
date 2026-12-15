import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('login', () => {
  it('cambia el usuario actual y saluda', () => {
    const r = executeCommand('login alumnoxx');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('Bienvenido, alumnoxx.');
    expect(useTerminalStore.getState().user).toBe('alumnoxx');
    expect(executeCommand('whoami').stdout).toBe('alumnoxx\n');
  });

  it('sin usuario: exit 1 y no cambia el usuario', () => {
    const r = executeCommand('login');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('se requiere un nombre de usuario');
    expect(useTerminalStore.getState().user).toBe('usuario');
  });
});
