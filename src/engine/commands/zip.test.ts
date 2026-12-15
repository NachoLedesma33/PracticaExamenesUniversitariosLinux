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

describe('zip', () => {
  it('crea el archivo listando cada origen agregado', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/a.txt`, 'aaa');
    s.createFile(`${HOME}/b.txt`, 'bbb');
    const r = executeCommand('zip salida.zip a.txt b.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('adding: a.txt');
    expect(r.stdout).toContain('adding: b.txt');
    expect(s.readFile(`${HOME}/salida.zip`)).toContain('[zip archive containing: a.txt, b.txt]');
  });

  it('con menos de 2 argumentos: uso exit 1', () => {
    const r = executeCommand('zip salida.zip');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('uso:');
  });

  it('origen inexistente: exit 1 y no crea el zip', () => {
    const s = useTerminalStore.getState();
    const r = executeCommand('zip salida.zip nope.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No existe el archivo o el directorio');
    expect(s.nodeExists(`${HOME}/salida.zip`)).toBe(false);
  });

  it('ENOTDIR en origen: mensaje No es un directorio', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/a.txt`, 'aaa');
    const r = executeCommand('zip salida.zip a.txt/hijo');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No es un directorio');
  });

  it('origen sin lectura: Permission denied y no crea el zip', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/secreto.txt`, 'x');
    s.setNode(`${HOME}/secreto.txt`, { ...s.getNode(`${HOME}/secreto.txt`)!, permissions: { owner: 'usuario', group: 'usuarios', mode: '------' } });
    const r = executeCommand('zip salida.zip secreto.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Permission denied');
    expect(s.nodeExists(`${HOME}/salida.zip`)).toBe(false);
  });

  it('destino en directorio de solo lectura: Permission denied', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/a.txt`, 'aaa');
    s.createDir(`${HOME}/rodir`);
    s.setNode(`${HOME}/rodir`, { ...s.getNode(`${HOME}/rodir`)!, permissions: { owner: 'root', group: 'root', mode: 'rwxr-xr-x' } });
    const r = executeCommand('zip rodir/salida.zip a.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Permission denied');
    expect(s.nodeExists(`${HOME}/rodir/salida.zip`)).toBe(false);
  });

  it('destino que ya existe como directorio: Es un directorio', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/a.txt`, 'aaa');
    s.createDir(`${HOME}/dirzip`);
    const r = executeCommand('zip dirzip a.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Es un directorio');
  });

  it('-r con árbol que contiene un ilegible: Permission denied sin crear', () => {
    const s = useTerminalStore.getState();
    s.createDir(`${HOME}/dir`);
    s.createFile(`${HOME}/dir/ok.txt`, 'ok');
    s.createFile(`${HOME}/dir/malo.txt`, 'x');
    s.setNode(`${HOME}/dir/malo.txt`, { ...s.getNode(`${HOME}/dir/malo.txt`)!, permissions: { owner: 'usuario', group: 'usuarios', mode: '------' } });
    const r = executeCommand('zip -r salida.zip dir');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Permission denied');
    expect(s.nodeExists(`${HOME}/salida.zip`)).toBe(false);
  });
});
