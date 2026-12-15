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

describe('rmdir', () => {
  it('elimina un directorio vacío', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/vacia`);
    expect(executeCommand('rmdir vacia').exitCode).toBe(0);
    expect(store.nodeExists(`${HOME}/vacia`)).toBe(false);
  });

  it('no vacío: exit 1 El directorio no está vacío', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/llena`);
    store.createFile(`${HOME}/llena/x.txt`, 'x');
    const r = executeCommand('rmdir llena');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('El directorio no está vacío');
    expect(store.nodeExists(`${HOME}/llena`)).toBe(true);
  });

  it('sobre un archivo: exit 1 No es un directorio', () => {
    const r = executeCommand('rmdir notas.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No es un directorio');
  });

  it('inexistente: exit 1', () => {
    const r = executeCommand('rmdir /noexiste123');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('/noexiste123');
  });

  it('sin operando: exit 1', () => {
    expect(executeCommand('rmdir').exitCode).toBe(1);
  });
});
