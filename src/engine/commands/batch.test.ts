import { describe, it, expect } from 'vitest';
import { executeCommand } from '../executor';

describe('batch', () => {
  it('schedules job at now by default', () => {
    const r = executeCommand('batch');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('warning: commands will be executed using /bin/sh\njob 1 at now\n');
  });

  it('includes command passed as arguments', () => {
    const r = executeCommand('batch echo tarea');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('at> echo tarea');
    expect(r.stdout).toContain('job 1 at now');
  });

  it('rejects unknown flag', () => {
    const r = executeCommand('batch -x');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('opción desconocida');
  });
});
