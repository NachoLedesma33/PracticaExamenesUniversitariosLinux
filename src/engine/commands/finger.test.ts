import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('finger', () => {
  it('sin argumento muestra la ficha del usuario actual (desde /etc/passwd)', () => {
    const r = executeCommand('finger');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('Login: usuario');
    expect(r.stdout).toContain('Home: /home/usuario');
    expect(r.stdout).toContain('Shell: /bin/bash');
    expect(r.stdout).toContain('pts/0');
  });

  it('usuario existente sin sesión: avisa (sin sesión iniciada)', () => {
    const r = executeCommand('finger root');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('Home: /root');
    expect(r.stdout).toContain('(sin sesión iniciada)');
  });

  it('usuario inexistente en /etc/passwd: exit 1 no such user', () => {
    const r = executeCommand('finger fantasma123');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('finger: fantasma123: no such user');
  });

  it('alumno20 tiene sesión pero no está en /etc/passwd: exit 1', () => {
    const r = executeCommand('finger alumno20');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('no such user');
  });
});
