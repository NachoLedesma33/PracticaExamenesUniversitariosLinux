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

describe('touch', () => {
  it('crea un archivo vacío nuevo', () => {
    const r = executeCommand('touch nuevo.txt');
    expect(r.exitCode).toBe(0);
    const store = useTerminalStore.getState();
    expect(store.nodeExists(`${HOME}/nuevo.txt`)).toBe(true);
    expect(store.readFile(`${HOME}/nuevo.txt`)).toBe('');
  });

  it('sobre uno existente no borra el contenido', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/con.txt`, 'contenido');
    expect(executeCommand('touch con.txt').exitCode).toBe(0);
    expect(store.readFile(`${HOME}/con.txt`)).toBe('contenido');
  });

  it('crea varios archivos de una vez', () => {
    expect(executeCommand('touch t1.txt t2.txt').exitCode).toBe(0);
    const store = useTerminalStore.getState();
    expect(store.nodeExists(`${HOME}/t1.txt`)).toBe(true);
    expect(store.nodeExists(`${HOME}/t2.txt`)).toBe(true);
  });

  it('sin operando: exit 1', () => {
    const r = executeCommand('touch');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('touch: falta un operando');
  });

  it('en directorio inexistente: exit 1 No existe el archivo o el directorio', () => {
    const r = executeCommand('touch /noexiste123/x.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No existe el archivo o el directorio');
  });
});
