import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('sync', () => {
  it('exit 0 sin salida y registra lastSyncAt', () => {
    const antes = Date.now();
    const r = executeCommand('sync');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('');
    expect(r.stderr).toBe('');
    const last = useTerminalStore.getState().lastSyncAt;
    expect(last).not.toBeNull();
    expect(last!).toBeGreaterThanOrEqual(antes);
  });
});
