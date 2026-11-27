import { describe, it, expect } from 'vitest';
import { executeCommand } from '../executor';

describe('cron', () => {
  it('starts daemon by default', () => {
    const r = executeCommand('cron');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('cron: daemon iniciado (5 tareas)\n');
  });

  it('supports foreground mode', () => {
    const r = executeCommand('cron -f');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('primer plano');
  });

  it('lists scheduled tasks with -l', () => {
    const r = executeCommand('cron -l');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('30 18 * 5 3 ps');
    expect(r.stdout).toContain('45 18 */3 8,10,12 * ps');
  });

  it('rejects unknown flag', () => {
    const r = executeCommand('cron -x');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('opción desconocida');
  });

  it('rejects extra arguments', () => {
    const r = executeCommand('cron foo');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('argumento desconocido');
  });
});
