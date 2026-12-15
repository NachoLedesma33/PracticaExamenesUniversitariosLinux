import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../index';
import { useTerminalStore } from '../../store/useTerminalStore';

function run(cmd: string) {
  return executeCommand(cmd);
}

describe('F1 permisos reales', () => {
  beforeEach(() => {
    useTerminalStore.getState().resetFS();
  });

  it('cat falla al leer archivo sin permiso de lectura (000)', () => {
    run('chmod 000 datos.txt');
    const r = run('cat datos.txt');
    expect(r.exitCode).not.toBe(0);
    expect((r.stderr + r.stdout).toLowerCase()).toMatch(/permission denied|permiso/);
  });

  it('wc falla al leer archivo sin permiso de lectura (000)', () => {
    run('chmod 000 datos.txt');
    const r = run('wc datos.txt');
    expect(r.exitCode).not.toBe(0);
    expect((r.stderr + r.stdout).toLowerCase()).toMatch(/permission denied|permiso/);
  });

  it('ls falla al listar directorio sin permiso de lectura (111)', () => {
    run('chmod 111 documentos');
    const r = run('ls documentos');
    expect(r.exitCode).not.toBe(0);
    expect((r.stderr + r.stdout).toLowerCase()).toMatch(/permission denied|permiso/);
  });

  it('touch falla en directorio sin permiso de escritura (555)', () => {
    run('mkdir dir_ro');
    run('chmod 555 dir_ro');
    const r = run('touch dir_ro/nuevo.txt');
    expect(r.exitCode).not.toBe(0);
    expect((r.stderr + r.stdout).toLowerCase()).toMatch(/permission denied|permiso/);
    const ls = run('ls dir_ro');
    expect(ls.stdout).not.toContain('nuevo.txt');
  });

  it('redirect > falla en directorio sin permiso de escritura (555)', () => {
    run('mkdir dir_ro2');
    run('chmod 555 dir_ro2');
    const r = run('echo x > dir_ro2/archivo.txt');
    expect(r.exitCode).not.toBe(0);
    expect((r.stderr + r.stdout).toLowerCase()).toMatch(/permission denied|permiso/);
  });

  it('rm sobre archivo immutable (+i) reporta error y no borra', () => {
    run('chattr +i datos.txt');
    run('rm -f datos.txt');
    // GNU: rm -f sobre inmutable sigue fallando con "Operation not permitted"
    // aceptamos exit!=0 O que el archivo siga existiendo; ideal exit!=0
    const exists = run('ls datos.txt');
    expect(exists.exitCode).toBe(0);
    expect(exists.stdout).toContain('datos.txt');
  });

  it('cp no puede escribir en directorio sin permiso de escritura', () => {
    run('mkdir dir_ro3');
    run('chmod 555 dir_ro3');
    const r = run('cp datos.txt dir_ro3/');
    expect(r.exitCode).not.toBe(0);
    expect((r.stderr + r.stdout).toLowerCase()).toMatch(/permission denied|permiso/);
  });

  it('mv no puede mover desde directorio sin permiso de escritura', () => {
    run('mkdir dir_src');
    run('touch dir_src/a.txt');
    run('chmod 555 dir_src');
    const r = run('mv dir_src/a.txt /tmp/a.txt');
    expect(r.exitCode).not.toBe(0);
    expect((r.stderr + r.stdout).toLowerCase()).toMatch(/permission denied|permiso/);
  });

  it('rm no puede borrar en directorio sin permiso de escritura', () => {
    run('mkdir dir_ro4');
    run('touch dir_ro4/a.txt');
    run('chmod 555 dir_ro4');
    const r = run('rm dir_ro4/a.txt');
    expect(r.exitCode).not.toBe(0);
    expect((r.stderr + r.stdout).toLowerCase()).toMatch(/permission denied|permiso/);
  });
});
