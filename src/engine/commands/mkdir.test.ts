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

describe('mkdir', () => {
  it('crea un directorio simple', () => {
    const r = executeCommand('mkdir nueva');
    expect(r.exitCode).toBe(0);
    expect(useTerminalStore.getState().nodeExists(`${HOME}/nueva`)).toBe(true);
  });

  it('sin operando: exit 1', () => {
    const r = executeCommand('mkdir');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('mkdir: falta un operando');
  });

  it('ya existe: exit 1 sin -p, exit 0 con -p', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/existe`);
    const r = executeCommand('mkdir existe');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('El archivo ya existe');
    expect(executeCommand('mkdir -p existe').exitCode).toBe(0);
  });

  it('padre inexistente sin -p: exit 1; con -p crea la cadena', () => {
    const before = executeCommand('mkdir a/b/c');
    expect(before.exitCode).toBe(1);
    expect(before.stderr).toContain('No existe el archivo o el directorio');
    const after = executeCommand('mkdir -p a/b/c');
    expect(after.exitCode).toBe(0);
    expect(useTerminalStore.getState().nodeExists(`${HOME}/a/b/c`)).toBe(true);
  });

  it('crea varios directorios en una llamada', () => {
    expect(executeCommand('mkdir d1 d2').exitCode).toBe(0);
    const store = useTerminalStore.getState();
    expect(store.nodeExists(`${HOME}/d1`)).toBe(true);
    expect(store.nodeExists(`${HOME}/d2`)).toBe(true);
  });
});
