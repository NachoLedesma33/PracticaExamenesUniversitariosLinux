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
    const data = r.stdout.split('\n').filter((l) => l.includes('456'));
    expect(data.length).toBe(1);
  });

  it('columnas alineadas: cada valor termina bajo su etiqueta', () => {
    const r = executeCommand('vmstat');
    const [groupLine, labelLine, dataLine] = r.stdout.split('\n');
    expect(groupLine.length).toBe(labelLine.length);
    expect(labelLine.length).toBe(dataLine.length);
    expect(dataLine.indexOf('456') + 3).toBe(labelLine.indexOf('swpd') + 4);
    expect(dataLine.indexOf('2144') + 4).toBe(labelLine.indexOf('libre') + 5);
    expect(dataLine.indexOf('4888') + 4).toBe(labelLine.indexOf('cache') + 5);
    expect(dataLine.indexOf('96') + 2).toBe(labelLine.indexOf('id') + 2);
  });

  it('vmstat <intervalo> <cantidad> repite la cantidad pedida', () => {
    const r = executeCommand('vmstat 2 3');
    expect(r.exitCode).toBe(0);
    expect(r.stdout.split('\n').filter((l) => l.includes('456')).length).toBe(3);
  });
});
