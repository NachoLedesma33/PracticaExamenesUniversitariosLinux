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

describe('w', () => {
  it('encabezado de uptime + sesiones logueadas con su shell', () => {
    const r = executeCommand('w');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('up 1 day');
    expect(r.stdout).toContain('2 users');
    expect(r.stdout).toContain('USER');
    expect(r.stdout).toContain('LOGIN@');
    expect(r.stdout).toContain('WHAT');
    expect(r.stdout).toMatch(/usuario\s+pts\/0/);
    expect(r.stdout).toMatch(/alumno20\s+pts\/1/);
    // WHAT sale de la tabla de procesos: la shell de cada sesión.
    expect(r.stdout).toContain('bash');
  });

  it('con argumento filtra por usuario', () => {
    const r = executeCommand('w usuario');
    expect(r.stdout).toContain('usuario');
    expect(r.stdout).not.toContain('alumno20');
    expect(r.stdout).toContain('2 users');
  });

  it('usuario no logueado: solo encabezados', () => {
    const r = executeCommand('w fantasma');
    const lines = r.stdout.trim().split('\n');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain('up 1 day');
    expect(lines[1]).toContain('USER');
  });
});
