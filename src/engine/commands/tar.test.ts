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

function crearArbol() {
  const s = useTerminalStore.getState();
  s.createDir(`${HOME}/dire1`);
  s.createFile(`${HOME}/dire1/archivo_a.txt`, 'contenido a');
  s.createFile(`${HOME}/dire1/archivo_b.txt`, 'contenido b');
  return s;
}

describe('tar', () => {
  it('cvf crea el archivo con manifiesto TAR1: y -v lista entradas', () => {
    crearArbol();
    const r = executeCommand('tar cvf copia.tar dire1');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('dire1/archivo_a.txt');
    const s = useTerminalStore.getState();
    expect(s.readFile(`${HOME}/copia.tar`)).toContain('TAR1:');
  });

  it('tf lista el contenido sin verbose (nombres solos, dir con /)', () => {
    crearArbol();
    executeCommand('tar cvf copia.tar dire1');
    const r = executeCommand('tar tf copia.tar');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('dire1/');
    expect(r.stdout).toContain('dire1/archivo_a.txt');
    expect(r.stdout).not.toContain('-rw-r--r--');
  });

  it('tvf con -v muestra permisos y tamaños', () => {
    crearArbol();
    executeCommand('tar cvf copia.tar dire1');
    const r = executeCommand('tar tvf copia.tar');
    expect(r.exitCode).toBe(0);
    // verbose viene del modo 'v' en tvf
    expect(r.stdout).toContain('usuario/usuarios');
  });

  it('xvf extrae restaurando contenido en otro directorio con -C', () => {
    crearArbol();
    executeCommand('tar cvf copia.tar dire1');
    const s = useTerminalStore.getState();
    s.removeNode(`${HOME}/dire1`);
    s.createDir(`${HOME}/out`);
    const r = executeCommand(`tar xvf copia.tar -C ${HOME}/out`);
    expect(r.exitCode).toBe(0);
    expect(s.readFile(`${HOME}/out/dire1/archivo_a.txt`)).toBe('contenido a');
    expect(s.readFile(`${HOME}/out/dire1/archivo_b.txt`)).toBe('contenido b');
  });

  it('-C a directorio inexistente: exit 1 (no extrae en silencio al cwd)', () => {
    crearArbol();
    executeCommand('tar cvf copia.tar dire1');
    const s = useTerminalStore.getState();
    s.removeNode(`${HOME}/dire1`);
    const r = executeCommand('tar xvf copia.tar -C /noexiste123');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No existe el archivo o el directorio');
    expect(s.nodeExists(`${HOME}/dire1/archivo_a.txt`)).toBe(false);
  });

  it('crear con archivo inexistente entre los operandos: exit 1', () => {
    crearArbol();
    const r = executeCommand('tar cvf copia.tar dire1 nope.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No existe');
  });

  it('archivo común no-tar con -tf: exit 1 no parece un archivo tar', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/origen.txt`, 'hola');
    const r = executeCommand('tar -tf origen.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('no parece un archivo tar');
    expect(r.stdout).not.toContain('(simulado)');
  });

  it('listar archivo inexistente: exit 1 con salida simulada', () => {
    const r = executeCommand('tar tvf nope.tar');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No se puede abrir');
    expect(r.simulatedOutput).toContain('Pero si existiera');
  });

  it('entrada ilegible al crear: Permission denied y no se crea el archivo', () => {
    const s = crearArbol();
    s.setNode(`${HOME}/dire1/archivo_a.txt`, { ...s.getNode(`${HOME}/dire1/archivo_a.txt`)!, permissions: { owner: 'usuario', group: 'usuarios', mode: '------' } });
    const r = executeCommand('tar cvf copia.tar dire1');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Permission denied');
    expect(s.nodeExists(`${HOME}/copia.tar`)).toBe(false);
  });

  it('crear hacia directorio de solo lectura: Permission denied', () => {
    crearArbol();
    const s = useTerminalStore.getState();
    s.createDir(`${HOME}/rodir`);
    s.setNode(`${HOME}/rodir`, { ...s.getNode(`${HOME}/rodir`)!, permissions: { owner: 'root', group: 'root', mode: 'rwxr-xr-x' } });
    const r = executeCommand('tar cvf rodir/copia.tar dire1');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Permission denied');
    expect(s.nodeExists(`${HOME}/rodir/copia.tar`)).toBe(false);
  });

  it('el destino si es un directorio existente: Es un directorio', () => {
    crearArbol();
    const r = executeCommand('tar cvf dire1 dire1');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Es un directorio');
  });

  it('rf agrega entradas a un archivo existente', () => {
    const s = crearArbol();
    executeCommand('tar cvf copia.tar dire1/archivo_a.txt');
    const r = executeCommand('tar rvf copia.tar dire1/archivo_b.txt');
    expect(r.exitCode).toBe(0);
    const list = executeCommand('tar tf copia.tar');
    expect(list.stdout).toContain('dire1/archivo_a.txt');
    expect(list.stdout).toContain('dire1/archivo_b.txt');
    void s;
  });

  it('sin operación: uso exit 1', () => {
    const r = executeCommand('tar');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('uso:');
  });

  it('cvf sin archivos crea manifiesto TAR1: vacío válido y tvf sale 0', () => {
    const s = useTerminalStore.getState();
    const r = executeCommand('tar cvf vacio.tar');
    expect(r.exitCode).toBe(0);
    expect(s.readFile(`${HOME}/vacio.tar`)).toContain('TAR1:');
    const t = executeCommand('tar tf vacio.tar');
    expect(t.exitCode).toBe(0);
    expect(t.stdout).toBe('');
  });
});
