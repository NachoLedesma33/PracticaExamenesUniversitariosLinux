import { describe, it, expect } from 'vitest';
import { executeCommand } from '../executor';

describe('at', () => {
  it('schedules job at given time', () => {
    const r = executeCommand('at 14:30');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('warning: commands will be executed using /bin/sh\njob 1 at Wed Jun 10 14:30:00 2026\n');
  });

  it('accepts now', () => {
    const r = executeCommand('at now');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('14:30:00');
  });

  it('lists job with -l', () => {
    const r = executeCommand('at -l');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('Wed Jun 10 14:30:00 2026 usuario');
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
