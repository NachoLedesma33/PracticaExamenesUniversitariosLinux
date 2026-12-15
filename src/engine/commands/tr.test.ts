import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('tr', () => {
  it('traduce caracteres en un pipe (rango a-z -> A-Z)', () => {
    const r = executeCommand('echo hola | tr a-z A-Z');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('HOLA\n');
  });

  it('traduce uno a uno sin rangos', () => {
    expect(executeCommand('echo hola | tr lL o0').stdout).toBe('hooa\n');
    expect(executeCommand('echo abc | tr abc xyz').stdout).toBe('xyz\n');
  });

  it('-d borra los caracteres del set', () => {
    const r = executeCommand('echo hola | tr -d l');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('hoa\n');
  });

  it('-s comprime repeticiones del set', () => {
    expect(executeCommand('echo aaa | tr -s a').stdout).toBe('a\n');
  });

  it('sin sets: exit 1 con uso', () => {
    const r = executeCommand('tr');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('tr: uso:');
  });
});
