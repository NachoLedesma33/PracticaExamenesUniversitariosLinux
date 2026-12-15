import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

const HOME = '/home/usuario';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd(HOME);
  store.createDir(`${HOME}/proyectos`);
});

describe('cd', () => {
  it('cambia a un directorio relativo y absoluto', () => {
    expect(executeCommand('cd proyectos').exitCode).toBe(0);
    expect(useTerminalStore.getState().cwd).toBe(`${HOME}/proyectos`);
    expect(executeCommand('cd /tmp').exitCode).toBe(0);
    expect(useTerminalStore.getState().cwd).toBe('/tmp');
  });

  it('sin argumentos va al home', () => {
    executeCommand('cd /tmp');
    expect(executeCommand('cd').exitCode).toBe(0);
    expect(useTerminalStore.getState().cwd).toBe(HOME);
  });

  it('cd - vuelve al directorio anterior', () => {
    executeCommand('cd /tmp');
    expect(executeCommand('cd -').exitCode).toBe(0);
    expect(useTerminalStore.getState().cwd).toBe(HOME);
  });

  it('directorio inexistente: exit 1 y cwd no cambia', () => {
    const r = executeCommand('cd /noexiste123');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('cd: /noexiste123: No existe el archivo o el directorio');
    expect(useTerminalStore.getState().cwd).toBe(HOME);
  });

  it('archivo regular: exit 1 No es un directorio', () => {
    const r = executeCommand('cd notas.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('cd: notas.txt: No es un directorio');
    expect(useTerminalStore.getState().cwd).toBe(HOME);
  });
});
