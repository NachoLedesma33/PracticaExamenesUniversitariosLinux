import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('who', () => {
  it('lista las sesiones activas (usuario y alumno20)', () => {
    const r = executeCommand('who');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toMatch(/usuario\s+pts\/0 \d{4}-\d{2}-\d{2} \d{2}:\d{2} \(sopractica\)/);
    expect(r.stdout).toContain('alumno20 pts/1');
  });

  it('alinea columnas: tty y fecha arrancan igual en todas las filas', () => {
    const r = executeCommand('who');
    const lines = r.stdout.trim().split('\n');
    expect(lines.length).toBeGreaterThan(1);
    const ttyIdx = lines.map((l) => l.indexOf('pts/'));
    const dateIdx = lines.map((l) => l.search(/\d{4}-\d{2}-\d{2}/));
    for (let i = 1; i < lines.length; i++) {
      expect(ttyIdx[i]).toBe(ttyIdx[0]);
      expect(dateIdx[i]).toBe(dateIdx[0]);
    }
  });

  it('-q lista solo usuarios y la línea de conteo', () => {
    const r = executeCommand('who -q');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('usuario');
    expect(r.stdout).toContain('# usuarios=2');
    expect(r.stdout).not.toContain('pts/0');
  });

  it('tras logout del usuario actual ya no aparece', () => {
    executeCommand('logout');
    const r = executeCommand('who');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).not.toContain('usuario pts/0');
    expect(r.stdout).toContain('alumno20');
  });
});
