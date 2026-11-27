import { describe, it, expect } from 'vitest';
import { executeCommand } from '../executor';

describe('fg', () => {
  it('resumes current job by default', () => {
    const r = executeCommand('fg');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('find / -name *.txt\n');
  });

  it('resumes job %1', () => {
    const r = executeCommand('fg %1');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('find / -name *.txt');
  });

  it('accepts numeric job id', () => {
    const r = executeCommand('fg 1');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('find / -name *.txt\n');
  });

  it('rejects missing job id', () => {
    const r = executeCommand('fg %9');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('inexistente');
  });

  it('rejects unknown flag', () => {
    const r = executeCommand('fg -x');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('opción desconocida');
  });
});
