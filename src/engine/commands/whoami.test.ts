import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('whoami', () => {
  it('imprime el usuario actual', () => {
    const r = executeCommand('whoami');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('usuario\n');
  });

  it('refleja el cambio de usuario', () => {
    const store = useTerminalStore.getState();
    store.setUser('root');
    expect(executeCommand('whoami').stdout).toBe('root\n');
  });
});
