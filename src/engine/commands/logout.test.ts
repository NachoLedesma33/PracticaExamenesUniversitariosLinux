import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('logout', () => {
  it('cierra la sesión del usuario actual y la quita de sessions', () => {
    const r = executeCommand('logout');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('Ha cerrado la sesión de usuario.');
    const s = useTerminalStore.getState();
    expect(s.sessions.some((x) => x.user === 'usuario')).toBe(false);
    expect(s.sessions.some((x) => x.user === 'alumno20')).toBe(true);
    expect(s.user).toBe('');
  });
});
