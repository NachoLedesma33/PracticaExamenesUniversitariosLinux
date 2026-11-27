import { describe, it, expect } from 'vitest';
import { executeCommand } from '../executor';

describe('atrm', () => {
  it('deletes job 1', () => {
    const r = executeCommand('atrm 1');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('job 1 eliminado\n');
  });

  it('rejects missing job', () => {
    const r = executeCommand('atrm');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('se esperaba id');
  });

  it('rejects other job ids', () => {
    const r = executeCommand('atrm 9');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('inexistente');
  });

  it('rejects flags', () => {
    const r = executeCommand('atrm 1 -x');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('opción desconocida');
  });
});
