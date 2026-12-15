import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('vmstat', () => {
  it('sin argumentos: encabezado + 1 línea de datos', () => {
    const r = executeCommand('vmstat');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('procs');
    expect(r.stdout).toContain('swpd');
    const data = r.stdout.split('\n').filter((l) => l.includes('456.0'));
    expect(data.length).toBe(1);
  });

  it('vmstat <intervalo> <cantidad> repite la cantidad pedida', () => {
    const r = executeCommand('vmstat 2 3');
    expect(r.exitCode).toBe(0);
    expect(r.stdout.split('\n').filter((l) => l.includes('456.0')).length).toBe(3);
  });
});
