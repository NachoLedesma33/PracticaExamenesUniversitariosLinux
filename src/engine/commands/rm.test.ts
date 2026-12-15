import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

const HOME = '/home/usuario';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd(HOME);
  store.createFile(`${HOME}/borrable.txt`, 'x');
});

describe('rm', () => {
  it('elimina un archivo', () => {
    expect(executeCommand('rm borrable.txt').exitCode).toBe(0);
    expect(useTerminalStore.getState().nodeExists(`${HOME}/borrable.txt`)).toBe(false);
  });

  it('inexistente: exit 1; con -f exit 0', () => {
    const r = executeCommand('rm fantasma.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('fantasma.txt');
    expect(executeCommand('rm -f fantasma.txt').exitCode).toBe(0);
  });

  it('directorio sin -r: exit 1 Es un directorio', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/carpeta`);
    const r = executeCommand('rm carpeta');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Es un directorio');
    expect(store.nodeExists(`${HOME}/carpeta`)).toBe(true);
  });

  it('con -r elimina el árbol completo', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/carpeta`);
    store.createFile(`${HOME}/carpeta/dentro.txt`, 'x');
    expect(executeCommand('rm -r carpeta').exitCode).toBe(0);
    expect(store.nodeExists(`${HOME}/carpeta`)).toBe(false);
  });

  it('-d elimina un directorio (vacío) sin -r', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/vacia`);
    expect(executeCommand('rm -d vacia').exitCode).toBe(0);
    expect(store.nodeExists(`${HOME}/vacia`)).toBe(false);
  });

  it('sin operando: exit 1', () => {
    const r = executeCommand('rm');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('rm: falta un operando');
  });
});
