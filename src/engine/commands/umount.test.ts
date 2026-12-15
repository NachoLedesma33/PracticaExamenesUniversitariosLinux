import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

const HOME = '/home/usuario';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd(HOME);
  store.createDir(`${HOME}/mntprueba`);
});

describe('umount', () => {
  it('desmonta un montaje creado con mount', () => {
    expect(executeCommand('mount tmpfs mntprueba').exitCode).toBe(0);
    const r = executeCommand('umount mntprueba');
    expect(r.exitCode).toBe(0);
    expect(useTerminalStore.getState().mounts.some((m) => m.target === `${HOME}/mntprueba`)).toBe(false);
  });

  it('desmontar algo no montado: exit 1', () => {
    const r = executeCommand('umount mntprueba');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('no está montado');
  });

  it('sin argumento: exit 1', () => {
    const r = executeCommand('umount');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('falta un punto de montaje');
  });

  it('-a conserva / y /home pero quita el resto', () => {
    executeCommand('mount tmpfs mntprueba');
    const r = executeCommand('umount -a');
    expect(r.exitCode).toBe(0);
    const mounts = useTerminalStore.getState().mounts;
    expect(mounts.some((m) => m.target === '/')).toBe(true);
    expect(mounts.some((m) => m.target === `${HOME}/mntprueba`)).toBe(false);
  });
});
