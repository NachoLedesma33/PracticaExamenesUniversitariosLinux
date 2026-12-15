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

describe('du', () => {
  it('sobre un archivo: 1K mínimo por archivo', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/a.txt`, 'hola');
    const r = executeCommand('du a.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('1\ta.txt');
  });

  it('-s sobre un directorio suma todo el árbol', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/dir`);
    store.createFile(`${HOME}/dir/a.txt`, '1234');
    store.createDir(`${HOME}/dir/sub`);
    store.createFile(`${HOME}/dir/sub/b.txt`, '12345');
    const r = executeCommand('du -s dir');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('2\tdir');
  });

  it('sin -s lista subdirectorios y el total', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/dir`);
    store.createDir(`${HOME}/dir/sub`);
    store.createFile(`${HOME}/dir/sub/b.txt`, '12345');
    const r = executeCommand('du dir');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('dir/sub');
    expect(r.stdout).toContain('1\tdir');
  });

  it('inexistente: exit 1 conservando lo ya impreso', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/ok.txt`, 'x');
    const r = executeCommand('du ok.txt nope.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stdout).toContain('ok.txt');
    expect(r.stderr).toContain('No existe el archivo o el directorio');
  });

  it('directorio sin lectura: exit 1 Permission denied (no un 0 silencioso)', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/privado`);
    store.createFile(`${HOME}/privado/x.txt`, 'secreto');
    store.setNode(`${HOME}/privado`, { ...store.getNode(`${HOME}/privado`)!, permissions: { owner: 'usuario', group: 'usuarios', mode: '------' } });
    const r = executeCommand('du privado');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Permission denied');
  });

  it('alinea tamaños: el tab arranca en la misma columna en todas las filas', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/big.txt`, 'x'.repeat(150000));
    store.createFile(`${HOME}/small.txt`, 'x');
    const r = executeCommand('du big.txt small.txt');
    expect(r.exitCode).toBe(0);
    const lines = r.stdout.replace(/\n$/, '').split('\n');
    expect(lines.length).toBe(2);
    expect(lines[0].indexOf('\t')).toBe(lines[1].indexOf('\t'));
    expect(lines[0]).toContain('\tbig.txt');
    expect(lines[1]).toContain('\tsmall.txt');
  });

  it('-h muestra tamaños humanos', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/grande.bin`, 'x'.repeat(1500 * 1024));
    const r = executeCommand('du -h grande.bin');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('1.5M');
  });
});
