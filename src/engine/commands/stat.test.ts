import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

const HOME = '/home/usuario';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd(HOME);
  store.createFile(`${HOME}/datos2.txt`, 'abc');
});

describe('stat', () => {
  it('archivo regular: formato GNU con tamaño, permisos y dueño', () => {
    const r = executeCommand('stat datos2.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('Archivo: datos2.txt');
    expect(r.stdout).toContain('Tamaño: 3');
    expect(r.stdout).toContain('Acceso: (0644/-rw-r--r--)');
    expect(r.stdout).toContain('1000/ usuario');
    expect(r.stdout).toMatch(/Inodo: \d+/);
    expect(r.stdout).toContain('Modificación:');
  });

  it('-c con formatos %n %s %F %a %A %U %G', () => {
    const r = executeCommand("stat -c '%n %s %F %a %A %U %G' datos2.txt");
    expect(r.exitCode).toBe(0);
    expect(r.stdout.trim()).toBe('datos2.txt 3 archivo regular 644 -rw-r--r-- usuario usuarios');
  });

  it('directorio: tamaño 4096 y enlaces > 1', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/carpeta`);
    const r = executeCommand('stat carpeta');
    expect(r.stdout).toContain('Tamaño: 4096');
    expect(r.stdout).toContain('Enlaces: 2');
    expect(r.stdout).toContain('(0755/drwxr-xr-x)');
  });

  it('symlink sin -L muestra el enlace; con -L sigue el destino', () => {
    expect(executeCommand('ln -s datos2.txt enlace_stat').exitCode).toBe(0);
    const plain = executeCommand('stat enlace_stat');
    expect(plain.stdout).toContain('Archivo: enlace_stat -> datos2.txt');
    expect(plain.stdout).toContain('Tamaño: 10');
    const followed = executeCommand('stat -L enlace_stat');
    expect(followed.stdout).toContain('Archivo: enlace_stat');
    expect(followed.stdout).not.toContain('->');
    expect(followed.stdout).toContain('Tamaño: 3');
  });

  it('inexistente: exit 1 con mensaje statx, pero sigue con los demás', () => {
    const r = executeCommand('stat noexiste.txt datos2.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain("no se puede statx 'noexiste.txt'");
    expect(r.stdout).toContain('Archivo: datos2.txt');
  });

  it('ENOTDIR (archivo/hijo)', () => {
    const r = executeCommand('stat datos2.txt/hijo');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No es un directorio');
  });

  it('sin operandos: error', () => {
    const r = executeCommand('stat');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('faltan operandos');
  });
});
