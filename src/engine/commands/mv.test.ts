import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

const HOME = '/home/usuario';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd(HOME);
  store.createFile(`${HOME}/viejo.txt`, 'datos\n');
});

describe('mv', () => {
  it('renombra: el origen desaparece y el destino queda con el contenido', () => {
    const r = executeCommand('mv viejo.txt nuevo.txt');
    expect(r.exitCode).toBe(0);
    const store = useTerminalStore.getState();
    expect(store.nodeExists(`${HOME}/viejo.txt`)).toBe(false);
    expect(store.readFile(`${HOME}/nuevo.txt`)).toBe('datos\n');
  });

  it('mueve dentro de un directorio existente', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/destino`);
    expect(executeCommand('mv viejo.txt destino').exitCode).toBe(0);
    expect(store.nodeExists(`${HOME}/viejo.txt`)).toBe(false);
    expect(store.readFile(`${HOME}/destino/viejo.txt`)).toBe('datos\n');
  });

  it('mueve varios orígenes a un directorio', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/extra.txt`, 'x');
    store.createDir(`${HOME}/destino`);
    expect(executeCommand('mv viejo.txt extra.txt destino').exitCode).toBe(0);
    expect(store.nodeExists(`${HOME}/destino/viejo.txt`)).toBe(true);
    expect(store.nodeExists(`${HOME}/destino/extra.txt`)).toBe(true);
  });

  it('fuente inexistente: exit 1 con hint en stderr', () => {
    const r = executeCommand('mv fantasma.txt destino.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('fantasma.txt');
  });

  it('faltan operandos: exit 1', () => {
    expect(executeCommand('mv').exitCode).toBe(1);
    expect(executeCommand('mv solo.txt').exitCode).toBe(1);
  });
});
