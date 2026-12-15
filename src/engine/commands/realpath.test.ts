import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

const HOME = '/home/usuario';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd(HOME);
  store.createFile(`${HOME}/real.txt`, 'contenido real\n');
  store.createDir(`${HOME}/sub`);
  store.createFile(`${HOME}/sub/otro.txt`, 'otro\n');
});

describe('realpath', () => {
  it('archivo común: ruta absoluta canónica', () => {
    const r = executeCommand('realpath real.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe(`${HOME}/real.txt\n`);
  });

  it('resuelve .. contra el cwd', () => {
    useTerminalStore.getState().setCwd(`${HOME}/sub`);
    const r = executeCommand('realpath ../real.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe(`${HOME}/real.txt\n`);
  });

  it('sigue un symlink al destino final', () => {
    executeCommand('ln -s real.txt enlace.txt');
    const r = executeCommand('realpath enlace.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe(`${HOME}/real.txt\n`);
  });

  it('symlink relativo dentro de un subdirectorio (relativo al enlace, no al cwd)', () => {
    executeCommand('ln -s otro.txt sub/enlace2.txt');
    const r = executeCommand('realpath sub/enlace2.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe(`${HOME}/sub/otro.txt\n`);
  });

  it('cadena de symlinks', () => {
    executeCommand('ln -s real.txt enlace1');
    executeCommand('ln -s enlace1 enlace2');
    const r = executeCommand('realpath enlace2');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe(`${HOME}/real.txt\n`);
  });

  it('symlink colgante en modo estricto: exit 1, sin stdout', () => {
    executeCommand('ln -s /no/existe fantasma');
    const r = executeCommand('realpath fantasma');
    expect(r.exitCode).toBe(1);
    expect(r.stdout).toBe('');
    expect(r.stderr).toContain('No existe el archivo o el directorio');
  });

  it('symlink colgante con -m: imprime la ruta del destino y sale 0', () => {
    executeCommand('ln -s /no/existe fantasma');
    const r = executeCommand('realpath -m fantasma');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe(`/no/existe\n`);
  });

  it('inexistente estricto: exit 1; con -m: canonicaliza y sale 0', () => {
    const strict = executeCommand('realpath nope.txt');
    expect(strict.exitCode).toBe(1);
    expect(strict.stdout).toBe('');
    const lax = executeCommand('realpath -m ./sub/../nope.txt');
    expect(lax.exitCode).toBe(0);
    expect(lax.stdout).toBe(`${HOME}/nope.txt\n`);
  });

  it('múltiples operandos: imprime cada ruta (no pierde la segunda)', () => {
    executeCommand('ln -s real.txt enlace.txt');
    const r = executeCommand('realpath enlace.txt sub/otro.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe(`${HOME}/real.txt\n${HOME}/sub/otro.txt\n`);
  });

  it('mezcla válido e inexistente: stdout con el válido, stderr con el error, exit 1', () => {
    const r = executeCommand('realpath real.txt nope.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stdout).toBe(`${HOME}/real.txt\n`);
    expect(r.stderr).toContain('nope.txt');
  });

  it('ln guarda el destino tal cual (relativo) y cat sigue el enlace del subdirectorio', () => {
    executeCommand('ln -s otro.txt sub/enlace2.txt');
    const node = useTerminalStore.getState().getNode(`${HOME}/sub/enlace2.txt`);
    expect(node?.linkTarget).toBe('otro.txt');
    expect(executeCommand('cat sub/enlace2.txt').stdout).toBe('otro\n');
  });

  it('symlink a un directorio como componente intermedio', () => {
    executeCommand('ln -s sub dirlink');
    expect(executeCommand('cat dirlink/otro.txt').stdout).toBe('otro\n');
    expect(executeCommand('realpath dirlink/otro.txt').stdout).toBe(`${HOME}/sub/otro.txt\n`);
  });

  it('sin operandos: exit 1 falta el operando', () => {
    const r = executeCommand('realpath');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('falta el operando');
  });
});
