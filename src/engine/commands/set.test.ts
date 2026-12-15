import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('set', () => {
  it('lista las variables de la shell incluyendo las de sesión', () => {
    executeCommand('MI_VAR="Hola mundo"');
    const r = executeCommand('set');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('HOME=/home/usuario');
    expect(r.stdout).toContain('USER=usuario');
    expect(r.stdout).toContain('MI_VAR=Hola mundo');
    expect(r.stdout).toContain('BASH=/bin/bash');
  });

  it('refleja cambios de PWD', () => {
    const s = useTerminalStore.getState();
    s.createDir('/home/usuario/otra');
    s.setCwd('/home/usuario/otra');
    expect(executeCommand('set').stdout).toContain('PWD=/home/usuario/otra');
  });
});
