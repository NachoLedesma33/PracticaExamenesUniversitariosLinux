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

describe('swapon', () => {
  it('-s lista el swap activo por defecto (/dev/sda3)', () => {
    const r = executeCommand('swapon -s');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('NOMBRE');
    expect(r.stdout).toContain('/dev/sda3');
  });

  it('alinea columnas: TAMAÑO/PRIO terminan bajo su etiqueta', () => {
    const r = executeCommand('swapon -s');
    const [header, row] = r.stdout.trim().split('\n');
    expect(row.indexOf('2097152') + 7).toBe(header.indexOf('TAMAÑO') + 6);
    expect(row.indexOf('-2') + 2).toBe(header.indexOf('PRIO') + 4);
    expect(row.indexOf('partition')).toBe(header.indexOf('TIPO'));
  });

  it('sin mkswap previo rechaza el archivo (no es área de swap)', () => {
    executeCommand('touch sw.img');
    const r = executeCommand('swapon sw.img');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('no es un área de swap');
  });

  it('tras mkswap activa y aparece en -s', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/sw.img`, 'x'.repeat(1024));
    expect(executeCommand('mkswap sw.img').exitCode).toBe(0);
    const r = executeCommand('swapon sw.img');
    expect(r.exitCode).toBe(0);
    expect(executeCommand('swapon -s').stdout).toContain(`${HOME}/sw.img`);
  });

  it('activar dos veces: exit 1 ya está activado', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/sw.img`, 'x');
    executeCommand('mkswap sw.img');
    executeCommand('swapon sw.img');
    const r = executeCommand('swapon sw.img');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('ya está activado');
  });

  it('inexistente: exit 1', () => {
    const r = executeCommand('swapon nope.img');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No existe el archivo o el directorio');
  });

  it('un directorio no se activa: exit 1', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/carpeta`);
    const r = executeCommand('swapon carpeta');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Es un directorio');
  });
});
