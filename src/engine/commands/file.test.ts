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

describe('file', () => {
  it('texto ASCII, vacío y directorio', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/texto.txt`, 'hola\nmundo\n');
    store.createFile(`${HOME}/vacio.txt`, '');
    store.createDir(`${HOME}/carpeta`);
    expect(executeCommand('file texto.txt').stdout.trim()).toBe('texto.txt: texto ASCII');
    expect(executeCommand('file vacio.txt').stdout.trim()).toBe('vacio.txt: vacío');
    expect(executeCommand('file carpeta').stdout.trim()).toBe('carpeta: directorio');
  });

  it('script shebang bash se reconoce como Bourne-Again', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/run.sh`, '#!/bin/bash\necho hola\n');
    const r = executeCommand('file run.sh');
    expect(r.stdout).toContain('run.sh:');
    expect(r.stdout).toContain('bash');
    expect(r.stdout).toContain('texto ASCII');
  });

  it('symlink: enlace simbólico a <destino>; -L sigue el tipo', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/datos.txt`, 'contenido');
    expect(executeCommand('ln -s datos.txt enlace_file').exitCode).toBe(0);
    expect(executeCommand('file enlace_file').stdout.trim()).toBe('enlace_file: enlace simbólico a datos.txt');
    expect(executeCommand('file -L enlace_file').stdout.trim()).toBe('enlace_file: texto ASCII');
  });

  it('detecta los formatos del simulador: tar, gzip y zip', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/datos.txt`, 'contenido');
    expect(executeCommand('tar cvf paquete.tar datos.txt').exitCode).toBe(0);
    expect(executeCommand('file paquete.tar').stdout).toContain('archivo tar');
    expect(executeCommand('gzip -k datos.txt').exitCode).toBe(0);
    expect(executeCommand('file datos.txt.gz').stdout).toContain('gzip');
    expect(executeCommand('zip archivo.zip datos.txt').exitCode).toBe(0);
    expect(executeCommand('file archivo.zip').stdout).toContain('Zip');
  });

  it('/bin/bash se reporta como ELF', () => {
    expect(executeCommand('file /bin/bash').stdout).toContain('ELF');
  });

  it('inexistente: exit 1 y sigue con el resto', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/ok.txt`, 'x\n');
    const r = executeCommand('file noexiste.txt ok.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain("cannot open 'noexiste.txt'");
    expect(r.stdout).toContain('ok.txt: texto ASCII');
  });

  it('sin permiso de lectura: Permission denied', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/secreto.txt`, 'secreto');
    expect(executeCommand('chmod 000 secreto.txt').exitCode).toBe(0);
    const r = executeCommand('file secreto.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Permission denied');
  });

  it('desde stdin (pipeline): standard input', () => {
    const r = executeCommand('echo hola | file');
    expect(r.stdout).toContain('standard input:');
    expect(r.stdout).toContain('texto ASCII');
  });
});
