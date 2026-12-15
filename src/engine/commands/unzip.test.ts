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

function crearZip() {
  const s = useTerminalStore.getState();
  s.createFile(`${HOME}/origen.txt`, 'contenido original');
  expect(executeCommand('zip archivo.zip origen.txt').exitCode).toBe(0);
  return s;
}

describe('unzip', () => {
  it('vuelve a crear el archivo extraído en el cwd', () => {
    const s = crearZip();
    s.removeNode(`${HOME}/origen.txt`);
    const r = executeCommand('unzip archivo.zip');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('inflating: origen.txt');
    expect(s.readFile(`${HOME}/origen.txt`)).toContain('[contenido extraído de archivo.zip: origen.txt]');
  });

  it('-l lista los archivos del zip', () => {
    crearZip();
    const r = executeCommand('unzip -l archivo.zip');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('origen.txt');
    expect(r.stdout).toContain('1 files');
  });

  it('-t verifica sin errores', () => {
    crearZip();
    const r = executeCommand('unzip -t archivo.zip');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('No errors detected');
  });

  it('-d extrae en el directorio destino', () => {
    const s = crearZip();
    s.createDir(`${HOME}/destino`);
    const r = executeCommand('unzip archivo.zip -d destino');
    expect(r.exitCode).toBe(0);
    expect(s.nodeExists(`${HOME}/destino/origen.txt`)).toBe(true);
  });

  it('-d a directorio inexistente: exit 1', () => {
    crearZip();
    const r = executeCommand('unzip archivo.zip -d /noexiste123');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No existe el directorio');
  });

  it('-d a un archivo: exit 1 No es un directorio', () => {
    crearZip();
    const r = executeCommand('unzip archivo.zip -d origen.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No es un directorio');
  });

  it('-d a directorio sin escritura: Permission denied', () => {
    const s = crearZip();
    s.createDir(`${HOME}/rodir`);
    s.setNode(`${HOME}/rodir`, { ...s.getNode(`${HOME}/rodir`)!, permissions: { owner: 'root', group: 'root', mode: 'rwxr-xr-x' } });
    const r = executeCommand('unzip archivo.zip -d rodir');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Permission denied');
  });

  it('archivo zip sin lectura: Permission denied', () => {
    const s = crearZip();
    s.setNode(`${HOME}/archivo.zip`, { ...s.getNode(`${HOME}/archivo.zip`)!, permissions: { owner: 'usuario', group: 'usuarios', mode: '------' } });
    const r = executeCommand('unzip archivo.zip');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Permission denied');
  });

  it('un directorio como archivo: Es un directorio', () => {
    const s = useTerminalStore.getState();
    s.createDir(`${HOME}/carpeta`);
    const r = executeCommand('unzip carpeta');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Es un directorio');
  });

  it('archivo que no es zip: inválido exit 1', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/plano.txt`, 'texto plano');
    const r = executeCommand('unzip plano.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('archivo zip inválido');
  });

  it('inexistente: exit 1 con salida simulada', () => {
    const r = executeCommand('unzip nope.zip');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('no se puede encontrar o abrir');
    expect(r.simulatedOutput).toContain('Pero si existiera');
  });

  it('sin argumentos: uso exit 1', () => {
    const r = executeCommand('unzip');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('uso:');
  });
});
