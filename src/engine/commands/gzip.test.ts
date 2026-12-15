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

function setPerms(path: string, mode: string) {
  const s = useTerminalStore.getState();
  s.setNode(path, { ...s.getNode(path)!, permissions: { owner: 'usuario', group: 'usuarios', mode } });
}

describe('gzip', () => {
  it('comprime: crea .gz con marcador GZ1: y borra el original', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/a.txt`, 'hola mundo\n');
    const r = executeCommand('gzip a.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('a.txt.gz comprimido');
    expect(s.nodeExists(`${HOME}/a.txt.gz`)).toBe(true);
    expect(s.readFile(`${HOME}/a.txt.gz`)).toBe('GZ1:hola%20mundo%0A');
    expect(s.nodeExists(`${HOME}/a.txt`)).toBe(false);
  });

  it('-k conserva el original', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/a.txt`, 'datos');
    const r = executeCommand('gzip -k a.txt');
    expect(r.exitCode).toBe(0);
    expect(s.nodeExists(`${HOME}/a.txt`)).toBe(true);
    expect(s.nodeExists(`${HOME}/a.txt.gz`)).toBe(true);
  });

  it('-c escribe a stdout y no toca archivos', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/a.txt`, 'datos');
    const r = executeCommand('gzip -c a.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('GZ1:datos');
    expect(s.nodeExists(`${HOME}/a.txt`)).toBe(true);
    expect(s.nodeExists(`${HOME}/a.txt.gz`)).toBe(false);
  });

  it('-9 informa el nivel en el mensaje', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/a.txt`, 'datos');
    const r = executeCommand('gzip -9 a.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('(nivel 9)');
  });

  it('comprimir un .gz ya comprimido: error y archivo intacto (no se pisa ni borra)', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/a.txt`, 'datos');
    executeCommand('gzip -k a.txt');
    const antes = s.readFile(`${HOME}/a.txt.gz`);
    const r = executeCommand('gzip a.txt.gz');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('ya tiene el sufijo');
    expect(s.readFile(`${HOME}/a.txt.gz`)).toBe(antes);
  });

  it('-d descomprime, restaura contenido y borra el .gz', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/a.txt`, 'hola mundo\n');
    executeCommand('gzip a.txt');
    const r = executeCommand('gzip -d a.txt.gz');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('a.txt descomprimido');
    expect(s.readFile(`${HOME}/a.txt`)).toBe('hola mundo\n');
    expect(s.nodeExists(`${HOME}/a.txt.gz`)).toBe(false);
  });

  it('-dk descomprime conservando el .gz', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/a.txt`, 'datos');
    executeCommand('gzip a.txt');
    const r = executeCommand('gzip -dk a.txt.gz');
    expect(r.exitCode).toBe(0);
    expect(s.nodeExists(`${HOME}/a.txt.gz`)).toBe(true);
    expect(s.readFile(`${HOME}/a.txt`)).toBe('datos');
  });

  it('descomprimir archivo sin sufijo .gz: error sufijo desconocido, intacto', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/datos`, 'GZ1:hola');
    const r = executeCommand('gunzip datos');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('sufijo desconocido');
    expect(s.readFile(`${HOME}/datos`)).toBe('GZ1:hola');
  });

  it('gunzip equivale a gzip -d', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/a.txt`, 'datos');
    executeCommand('gzip a.txt');
    const r = executeCommand('gunzip a.txt.gz');
    expect(r.exitCode).toBe(0);
    expect(s.readFile(`${HOME}/a.txt`)).toBe('datos');
  });

  it('zcat imprime el contenido sin crear ni borrar archivos', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/a.txt`, 'hola mundo');
    executeCommand('gzip a.txt');
    const r = executeCommand('zcat a.txt.gz');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('hola mundo');
    expect(s.nodeExists(`${HOME}/a.txt.gz`)).toBe(true);
    expect(s.nodeExists(`${HOME}/a.txt`)).toBe(false);
  });

  it('zcat sobre archivo plano (no gzip): formato no reconocido', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/plano.txt`, 'texto plano');
    const r = executeCommand('zcat plano.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('formato no reconocido');
  });

  it('pipe: echo hola | gzip produce salida GZ1: por stdout', () => {
    const r = executeCommand('echo hola | gzip');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('GZ1:hola');
  });

  it('pipe: echo hola | gzip | zcat vuelve el texto', () => {
    const r = executeCommand('echo hola | gzip | zcat');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('hola');
  });

  it('sin archivo ni stdin: exit 1 uso', () => {
    const r = executeCommand('gzip');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('uso:');
  });

  it('compress/uncompress usan marcador Z1: y sufijo .Z', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/a.txt`, 'datos');
    const r = executeCommand('compress a.txt');
    expect(r.exitCode).toBe(0);
    expect(s.readFile(`${HOME}/a.txt.Z`)).toContain('Z1:');
    const r2 = executeCommand('uncompress a.txt.Z');
    expect(r2.exitCode).toBe(0);
    expect(s.readFile(`${HOME}/a.txt`)).toBe('datos');
  });

  it('errores: inexistente, directorio, sin lectura', () => {
    const s = useTerminalStore.getState();
    const missing = executeCommand('gzip nope.txt');
    expect(missing.exitCode).toBe(1);
    expect(missing.stderr).toContain('No existe el archivo o el directorio');

    s.createDir(`${HOME}/carpeta`);
    const dir = executeCommand('gzip carpeta');
    expect(dir.exitCode).toBe(1);
    expect(dir.stderr).toContain('Es un directorio');

    s.createFile(`${HOME}/secreto.txt`, 'x');
    setPerms(`${HOME}/secreto.txt`, '------');
    const unreadable = executeCommand('gzip secreto.txt');
    expect(unreadable.exitCode).toBe(1);
    expect(unreadable.stderr).toContain('Permission denied');
    expect(s.nodeExists(`${HOME}/secreto.txt.gz`)).toBe(false);
  });
});
