import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('uptime', () => {
  it('returns real-clock uptime by default', () => {
    const r = executeCommand('uptime');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toMatch(/^\d{2}:\d{2}:\d{2} up 1 day, {2}\d+:\d{2}, {2}1 user, {2}load average: 0\.15, 0\.10, 0\.05\n$/);
  });

  it('returns pretty form with -p', () => {
    const r = executeCommand('uptime -p');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toMatch(/^up 1 day, {2}\d+:\d{2}\n$/);
  });

  it('rejects unknown flag', () => {
    const r = executeCommand('uptime -x');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('opción desconocida');
  });
});
