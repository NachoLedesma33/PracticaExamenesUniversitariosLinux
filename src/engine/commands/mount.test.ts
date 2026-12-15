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

describe('mount', () => {
  it('sin argumentos lista los montajes por defecto', () => {
    const r = executeCommand('mount');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('on / ');
  });

  it('monta tmpfs en un directorio existente y aparece en el listado', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/mntprueba`);
    const r = executeCommand('mount tmpfs mntprueba');
    expect(r.exitCode).toBe(0);
    expect(executeCommand('mount').stdout).toContain(`/home/usuario/mntprueba`);
    expect(useTerminalStore.getState().mounts.some((m) => m.target === `${HOME}/mntprueba` && m.source === 'tmpfs')).toBe(true);
  });

  it('origen inexistente: exit 1 y no crea montaje fantasma', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/mntprueba`);
    const antes = store.mounts.length;
    const r = executeCommand('mount /dev/nope123 mntprueba');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No existe el archivo o el directorio');
    expect(useTerminalStore.getState().mounts.length).toBe(antes);
  });

  it('destino inexistente: exit 1', () => {
    const r = executeCommand('mount tmpfs /noexiste-mnt-123');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No existe el archivo o el directorio');
  });

  it('destino que es archivo: exit 1 No es un directorio', () => {
    const r = executeCommand('mount tmpfs notas.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No es un directorio');
  });

  it('montar dos veces el mismo destino: exit 1 ya está montado', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/mntprueba`);
    expect(executeCommand('mount tmpfs mntprueba').exitCode).toBe(0);
    const r = executeCommand('mount tmpfs mntprueba');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('ya está montado');
  });

  it('remount,ro cambia las opciones a solo lectura', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/mntprueba`);
    executeCommand('mount tmpfs mntprueba');
    const r = executeCommand(`mount -o remount,ro ${HOME}/mntprueba`);
    expect(r.exitCode).toBe(0);
    expect(executeCommand('mount').stdout).toContain('mntprueba type tmpfs (ro)');
  });

  it('remount sobre destino no montado: exit 1', () => {
    const r = executeCommand('mount -o remount,ro /noestamontado');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('no está montado');
  });

  it('un argumento montado filtra el listado; uno inexistente da error (no lista todo)', () => {
    const ok = executeCommand('mount /');
    expect(ok.exitCode).toBe(0);
    expect(ok.stdout).toContain('on / ');
    const bad = executeCommand('mount /dev/nope123');
    expect(bad.exitCode).toBe(1);
    expect(bad.stderr).toContain('no está montado');
    expect(bad.stdout).toBe('');
  });
});
