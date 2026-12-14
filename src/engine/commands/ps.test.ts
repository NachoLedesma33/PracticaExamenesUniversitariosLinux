import { describe, it, expect } from 'vitest';
import { executeCommand } from '../executor';

describe('ps', () => {
  it('keeps default output', () => {
    const r = executeCommand('ps');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('  PID TTY          TIME CMD\n 1234 pts/0    00:00:01 bash\n 2345 pts/0    00:00:00 ps\n');
  });

  it('keeps long output with -l', () => {
    const r = executeCommand('ps -l');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('F S   UID   PID  PPID');
    expect(r.stdout).toContain('NI');
  });

  it('returns full output with -aef', () => {
    const r = executeCommand('ps -aef');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('UID        PID  PPID');
    expect(r.stdout).toContain('ps -aef');
  });

  it('returns full output with -ef', () => {
    const r = executeCommand('ps -ef');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('PPID');
    expect(r.stdout).toContain('usuario');
  });

  it('returns full output with aux', () => {
    const r = executeCommand('ps aux');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('VSZ   RSS TTY      STAT STIME   TIME COMMAND');
  });
});
