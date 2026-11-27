import { describe, it, expect } from 'vitest';
import { executeCommand } from '../executor';

describe('bg', () => {
  it('resumes current job by default', () => {
    const r = executeCommand('bg');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('[1]+ find / -name *.txt &\n');
  });

  it('resumes job %1', () => {
    const r = executeCommand('bg %1');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('find / -name *.txt &');
  });

  it('accepts numeric job id', () => {
    const r = executeCommand('bg 1');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('[1]+');
  });

  it('rejects missing job id', () => {
    const r = executeCommand('bg %9');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('inexistente');
  });

  it('rejects unknown flag', () => {
    const r = executeCommand('bg -x');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('opción desconocida');
  });
});
