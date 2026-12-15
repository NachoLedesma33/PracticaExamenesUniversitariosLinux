import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';
import { formatAtTime } from '../../utils/sim-clock';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('at', () => {
  it('schedules job at given time (hora real de hoy)', () => {
    const r = executeCommand('at 14:30');
    const now = new Date();
    const expected = formatAtTime(new Date(now.getFullYear(), now.getMonth(), now.getDate(), 14, 30, 0));

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain(`job 2 at ${expected}`);
  });

  it('accepts now', () => {
    const before = new Date();
    const r = executeCommand('at now');
    const after = new Date();

    expect(r.exitCode).toBe(0);
    const stamps = [formatAtTime(before), formatAtTime(after)];
    expect(stamps.some((s) => r.stdout.includes(s))).toBe(true);
  });

  it('lists job with -l', () => {
    const r = executeCommand('at -l');
    const { bootAt } = useTerminalStore.getState();
    const expected = formatAtTime(new Date(bootAt + (94500 + 86400) * 1000));

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain(`${expected} usuario`);
  });

  it('deletes job 1 with -d', () => {
    const r = executeCommand('at -d 1');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('job 1 eliminado');
  });

  it('rejects invalid time', () => {
    const r = executeCommand('at 25:00');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('hora inválida');
  });

  it('rejects missing job', () => {
    const r = executeCommand('at -d 9');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('inexistente');
  });
});
