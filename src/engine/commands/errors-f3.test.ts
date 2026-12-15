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

describe('cat (F3 mensajes por tipo)', () => {
  it('ENOENT: exit 1 + path en stderr', () => {
    const r = executeCommand('cat /noexiste123.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('/noexiste123.txt');
    expect(r.stderr).toContain('No existe');
  });

  it('ENOTDIR: archivo/hijo -> No es un directorio', () => {
    const r = executeCommand('cat notas.txt/hijo');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No es un directorio');
  });

  it('EISDIR: directorio -> Es un directorio', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/carpeta`);
    const r = executeCommand('cat carpeta');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Es un directorio');
  });

  it('mezcla válido + inexistente: stdout del válido, stderr y exit 1', () => {
    const r = executeCommand('cat notas.txt /noexiste123.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stdout).toContain('Apuntes');
    expect(r.stderr).toContain('/noexiste123.txt');
  });

  it('sigue symlink a archivo', () => {
    const r = executeCommand('cat enlace_datos');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('hola');
  });
});

describe('head/tail (F3 mensajes por tipo)', () => {
  it('head ENOENT: mensaje con razón No existe', () => {
    const r = executeCommand('head /noexiste123.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('/noexiste123.txt');
    expect(r.stderr).toContain('No existe');
  });

  it('head ENOTDIR: No es un directorio', () => {
    const r = executeCommand('head notas.txt/hijo');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No es un directorio');
  });

  it('head sigue symlink a archivo', () => {
    const r = executeCommand('head enlace_datos');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('hola');
  });

  it('tail ENOENT: mensaje con razón No existe', () => {
    const r = executeCommand('tail /noexiste123.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No existe');
  });

  it('tail ENOTDIR: No es un directorio', () => {
    const r = executeCommand('tail notas.txt/hijo');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No es un directorio');
  });
});

describe('ls (F3 mensajes por tipo + continuación)', () => {
  it('ENOENT solo: exit 1 + simulatedOutput pedagógico (compat)', () => {
    const r = executeCommand('ls /home/usuario/noexiste');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No existe');
    expect(r.simulatedOutput).toContain('si existiera');
  });

  it('ENOTDIR: No es un directorio', () => {
    const r = executeCommand('ls notas.txt/hijo');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No es un directorio');
  });

  it('mezcla válido + inexistente: lista el válido, stderr del inválido, exit 1', () => {
    const r = executeCommand('ls notas.txt /noexiste123');
    expect(r.exitCode).toBe(1);
    expect(r.stdout).toContain('notas.txt');
    expect(r.stderr).toContain('/noexiste123');
    expect(r.stderr).toContain('No existe');
  });

  it('symlink colgante como argumento: se lista por nombre, exit 0', () => {
    expect(executeCommand('ln -s /noexiste123.txt colgante').exitCode).toBe(0);
    const r = executeCommand('ls colgante');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('colgante');
  });

  it('symlink a directorio como argumento: lista el contenido', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/realconhijo`);
    store.createFile(`${HOME}/realconhijo/hijo.txt`, 'x');
    expect(executeCommand('ln -s realconhijo linkdir').exitCode).toBe(0);
    const r = executeCommand('ls linkdir');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('hijo.txt');
  });
});

describe('ln -s colgante (F3)', () => {
  it('ln -s a destino inexistente: exit 0 y crea el symlink', () => {
    const r = executeCommand('ln -s /noexiste123.txt colgante');
    expect(r.exitCode).toBe(0);
    const node = useTerminalStore.getState().getNode(`${HOME}/colgante`);
    expect(node?.type).toBe('l');
    expect(node?.linkTarget).toContain('noexiste123.txt');
  });

  it('ln -s a destino existente sigue funcionando', () => {
    const r = executeCommand('ln -s notas.txt enlace_notas');
    expect(r.exitCode).toBe(0);
    expect(useTerminalStore.getState().getNode(`${HOME}/enlace_notas`)?.type).toBe('l');
  });

  it('ln duro a origen inexistente sigue dando error', () => {
    const r = executeCommand('ln /noexiste.txt /home/usuario/dest.txt');
    expect(r.exitCode).toBe(1);
    expect(r.simulatedOutput).toBeDefined();
  });

  it('cat sobre symlink colgante recién creado: ENOENT exit 1, no vacío silencioso', () => {
    expect(executeCommand('ln -s /noexiste123.txt colgante').exitCode).toBe(0);
    const r = executeCommand('cat colgante');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No existe');
    expect(r.stdout).toBe('');
  });
});
