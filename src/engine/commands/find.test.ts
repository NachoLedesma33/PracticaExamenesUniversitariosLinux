import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('find (F2 errores honestos)', () => {
  it('path absoluto inexistente: exit 1 + stderr, sin salida', () => {
    const r = executeCommand('find /noexiste123 -name x');
    expect(r.exitCode).toBe(1);
    expect(r.stdout).toBe('');
    expect(r.stderr).toContain('/noexiste123');
  });

  it('path relativo inexistente: exit 1 + stderr, no busca en cwd', () => {
    const r = executeCommand('find noexiste123 -name notas.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stdout).not.toContain('notas.txt');
    expect(r.stderr).toContain('noexiste123');
  });

  it('path válido sigue funcionando', () => {
    const r = executeCommand('find /home/usuario -name notas.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('notas.txt');
  });

  it('mezcla válido + inexistente: busca en el válido, exit 1 con stderr', () => {
    const r = executeCommand('find /home/usuario /noexiste123 -name notas.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stdout).toContain('notas.txt');
    expect(r.stderr).toContain('/noexiste123');
  });
});
