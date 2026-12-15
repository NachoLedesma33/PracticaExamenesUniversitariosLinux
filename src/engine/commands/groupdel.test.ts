import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

function grupos(): string {
  return useTerminalStore.getState().readFile('/etc/group') ?? '';
}

describe('groupdel', () => {
  it('elimina un grupo que no es primario de nadie', () => {
    const r = executeCommand('groupdel curso');
    expect(r.exitCode).toBe(0);
    expect(grupos()).not.toContain('curso:');
  });

  it('grupo primario del root (gid 0): exit 1', () => {
    const r = executeCommand('groupdel root');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('grupo primario');
    expect(grupos()).toContain('root:');
  });

  it('inexistente: exit 1', () => {
    const r = executeCommand('groupdel nope123');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain("el grupo 'nope123' no existe");
  });

  it('sin argumento: exit 1', () => {
    const r = executeCommand('groupdel');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('faltan operandos');
  });
});
