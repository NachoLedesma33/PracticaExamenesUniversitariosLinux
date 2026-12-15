import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';
import { formatAtTime, UPTIME_SECONDS } from '../../utils/sim-clock';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('atq', () => {
  it('lists simulated job (mañana, misma hora del boot + uptime)', () => {
    const r = executeCommand('atq');
    const { bootAt } = useTerminalStore.getState();
    const expected = formatAtTime(new Date(bootAt + (UPTIME_SECONDS + 86400) * 1000));

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe(`1\t${expected} usuario\n`);
  });

  it('rejects arguments', () => {
    const r = executeCommand('atq foo');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('argumento desconocido');
  });

  it('rejects flags', () => {
    const r = executeCommand('atq -x');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('opción desconocida');
  });
});
