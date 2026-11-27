import { describe, it, expect, beforeEach } from 'vitest';
import { tee } from './tee';
import { useTerminalStore } from '../../store/useTerminalStore';

const HOME = '/home/usuario';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd(HOME);
});

describe('tee', () => {
  it('passes stdin through without targets', () => {
    const result = tee.execute([], [], 'hola\n');

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toBe('hola\n');
  });

  it('overwrites target', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/salida.txt`, 'viejo');

    const result = tee.execute(['salida.txt'], [], 'nuevo\n');

    expect(result.exitCode).toBe(0);
    expect(store.readFile(`${HOME}/salida.txt`)).toBe('nuevo\n');
  });

  it('appends with -a', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/salida.txt`, 'viejo\n');

    const result = tee.execute(['salida.txt'], ['-a'], 'nuevo\n');

    expect(result.stdout).toBe('nuevo\n');
    expect(store.readFile(`${HOME}/salida.txt`)).toBe('viejo\nnuevo\n');
  });

  it('writes multiple targets', () => {
    const store = useTerminalStore.getState();

    const result = tee.execute(['a.txt', 'b.txt'], [], 'x\n');

    expect(result.exitCode).toBe(0);
    expect(store.readFile(`${HOME}/a.txt`)).toBe('x\n');
    expect(store.readFile(`${HOME}/b.txt`)).toBe('x\n');
  });

  it('rejects read-only target', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/ro.txt`, 'original');
    store.getNode(`${HOME}/ro.txt`)!.permissions.mode = 'r--r--r--';

    const result = tee.execute(['ro.txt'], [], 'x\n');

    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain('Permission denied');
    expect(store.readFile(`${HOME}/ro.txt`)).toBe('original');
  });

  it('rejects missing parent directory', () => {
    const result = tee.execute(['inexistente/archivo.txt'], [], 'x\n');

    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain('No such file or directory');
  });
});
