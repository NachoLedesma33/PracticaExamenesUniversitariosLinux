import { describe, it, expect } from 'vitest';
import { executeCommand } from '../executor';

describe('uptime', () => {
  it('returns simulated uptime by default', () => {
    const r = executeCommand('uptime');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('10:30:45 up 1 day,  2:15,  1 user,  load average: 0.15, 0.10, 0.05\n');
  });

  it('returns pretty form with -p', () => {
    const r = executeCommand('uptime -p');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('up 1 day,  2:15\n');
  });

  it('rejects unknown flag', () => {
    const r = executeCommand('uptime -x');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('opción desconocida');
  });
});
