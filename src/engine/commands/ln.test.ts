import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

const HOME = '/home/usuario';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd(HOME);
  store.createFile(`${HOME}/datos.txt`, 'contenido datos\n');
});

describe('ln', () => {
  it('enlace duro: comparte i-nodo con el original', () => {
    expect(executeCommand('ln datos.txt duro.txt').exitCode).toBe(0);
    const store = useTerminalStore.getState();
    const orig = store.getNode(`${HOME}/datos.txt`);
    const hard = store.getNode(`${HOME}/duro.txt`);
    expect(hard?.type).not.toBe('d');
    expect(hard?.inode).toBe(orig?.inode);
    expect(store.readFile(`${HOME}/duro.txt`)).toBe('contenido datos\n');
  });

  it('enlace duro dentro de un directorio usa el nombre del origen', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/links`);
    expect(executeCommand('ln datos.txt links').exitCode).toBe(0);
    expect(store.getNode(`${HOME}/links/datos.txt`)?.inode).toBe(store.getNode(`${HOME}/datos.txt`)?.inode);
  });

  it('-s crea un symlink propio legible con cat', () => {
    expect(executeCommand('ln -s datos.txt blando.txt').exitCode).toBe(0);
    const store = useTerminalStore.getState();
    const sym = store.getNode(`${HOME}/blando.txt`);
    expect(sym?.type).toBe('l');
    expect(sym?.inode).not.toBe(store.getNode(`${HOME}/datos.txt`)?.inode);
    expect(executeCommand('cat blando.txt').stdout).toBe('contenido datos\n');
  });

  it('-s permite destino inexistente (symlink colgante)', () => {
    const r = executeCommand('ln -s /noexiste123.txt colgante.txt');
    expect(r.exitCode).toBe(0);
    expect(useTerminalStore.getState().getNode(`${HOME}/colgante.txt`)?.type).toBe('l');
  });

  it('duro con fuente inexistente: exit 1', () => {
    const r = executeCommand('ln fantasma.txt duro.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('fantasma.txt');
  });

  it('faltan operandos: exit 1', () => {
    expect(executeCommand('ln').exitCode).toBe(1);
    expect(executeCommand('ln datos.txt').exitCode).toBe(1);
  });
});
