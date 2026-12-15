import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

const HOME = '/home/usuario';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd(HOME);
  store.createFile(`${HOME}/origen.txt`, 'hola mundo\n');
});

describe('cp', () => {
  it('copia un archivo a un nombre nuevo con el mismo contenido', () => {
    const r = executeCommand('cp origen.txt copia.txt');
    expect(r.exitCode).toBe(0);
    const store = useTerminalStore.getState();
    expect(store.readFile(`${HOME}/copia.txt`)).toBe('hola mundo\n');
    expect(store.readFile(`${HOME}/origen.txt`)).toBe('hola mundo\n');
  });

  it('copia dentro de un directorio existente usando el basename', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/destino`);
    expect(executeCommand('cp origen.txt destino').exitCode).toBe(0);
    expect(store.readFile(`${HOME}/destino/origen.txt`)).toBe('hola mundo\n');
  });

  it('directorio sin -r: exit 1 se omitió el directorio', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/carpeta`);
    const r = executeCommand('cp carpeta otra');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('se omitió el directorio');
  });

  it('con -r copia el árbol completo', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/carpeta`);
    store.createDir(`${HOME}/carpeta/sub`);
    store.createFile(`${HOME}/carpeta/sub/deep.txt`, 'deep');
    expect(executeCommand('cp -r carpeta respaldo').exitCode).toBe(0);
    expect(store.readFile(`${HOME}/respaldo/sub/deep.txt`)).toBe('deep');
  });

  it('fuente inexistente: exit 1 con el path en stderr', () => {
    const r = executeCommand('cp /noexiste123.txt copia.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('/noexiste123.txt');
  });

  it('faltan operandos: exit 1', () => {
    expect(executeCommand('cp').exitCode).toBe(1);
    expect(executeCommand('cp solo.txt').exitCode).toBe(1);
  });
});
