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

describe('mkswap', () => {
  it('marca un archivo como área de swap con tamaño derivado del contenido', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/sw.img`, 'x'.repeat(2048));
    const r = executeCommand('mkswap sw.img');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('tamaño = 2 KiB');
    expect(useTerminalStore.getState().swapSignatures.some((s) => s.path === `${HOME}/sw.img`)).toBe(true);
  });

  it('acepta tamaño explícito en KiB como segundo argumento', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/sw.img`, 'x');
    const r = executeCommand('mkswap sw.img 1536');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('tamaño = 1536 KiB');
  });

  it('sin dispositivo: exit 1', () => {
    const r = executeCommand('mkswap');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('falta el dispositivo');
  });

  it('inexistente: exit 1 No existe', () => {
    const r = executeCommand('mkswap nope.img');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No existe el archivo o el directorio');
  });

  it('un directorio no puede ser swap: exit 1', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/carpeta`);
    const r = executeCommand('mkswap carpeta');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Es un directorio');
  });
});
