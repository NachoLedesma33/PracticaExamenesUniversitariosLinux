import { describe, it, expect } from 'vitest';
import { executeCommand } from '../executor';

describe('atq', () => {
  it('lists simulated job', () => {
    const r = executeCommand('atq');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('1\tWed Jun 10 14:30:00 2026 usuario\n');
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
