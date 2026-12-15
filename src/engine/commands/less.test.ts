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

describe('less', () => {
  it('muestra el contenido y el marcador (END)', () => {
    useTerminalStore.getState().createFile(`${HOME}/a.txt`, 'línea uno\nlínea dos');
    const r = executeCommand('less a.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('línea uno');
    expect(r.stdout).toContain('línea dos');
    expect(r.stdout).toContain('(END)');
  });

  it('sigue symlinks: muestra el contenido del destino', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/real.txt`, 'contenido real');
    executeCommand('ln -s real.txt enlace.txt');
    const r = executeCommand('less enlace.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('contenido real');
  });

  it('inexistente: exit 1', () => {
    const r = executeCommand('less nope.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No existe el archivo');
  });

  it('directorio: Es un directorio exit 1', () => {
    useTerminalStore.getState().createDir(`${HOME}/carpeta`);
    const r = executeCommand('less carpeta');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Es un directorio');
  });

  it('sin lectura: Permission denied', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/secreto.txt`, 'x');
    s.setNode(`${HOME}/secreto.txt`, { ...s.getNode(`${HOME}/secreto.txt`)!, permissions: { owner: 'usuario', group: 'usuarios', mode: '------' } });
    const r = executeCommand('less secreto.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Permission denied');
  });

  it('por pipe muestra el stdin', () => {
    const r = executeCommand('echo hola | less');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('hola');
    expect(r.stdout).toContain('(END)');
  });
});
