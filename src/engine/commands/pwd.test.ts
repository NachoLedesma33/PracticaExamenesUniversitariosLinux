import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('pwd', () => {
  it('imprime el directorio actual', () => {
    const r = executeCommand('pwd');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('/home/usuario\n');
  });

  it('refleja el cwd tras un cd', () => {
    executeCommand('cd /tmp');
    expect(executeCommand('pwd').stdout).toBe('/tmp\n');
  });
});
