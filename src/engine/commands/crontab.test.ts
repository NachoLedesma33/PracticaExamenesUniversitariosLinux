import { describe, it, expect } from 'vitest';
import { executeCommand } from '../executor';

describe('crontab', () => {
  it('lists current crontab', () => {
    const r = executeCommand('crontab -l');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('30 18 * 5 3 ps');
    expect(r.stdout).toContain('45 18 */3 8,10,12 * ps');
  });

  it('opens editor with -e', () => {
    const r = executeCommand('crontab -e');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('');
  });

  it('removes crontab with -r', () => {
    const r = executeCommand('crontab -r');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('');
  });

  it('accepts full cron line', () => {
    const r = executeCommand('crontab 30 18 * 5 3 ps');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('tarea instalada: 30 18 * 5 3 ps');
  });

  it('accepts ranges, steps and lists', () => {
    const r = executeCommand('crontab 0 17-23/2 * 12 2-4 who');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('17-23/2');
  });

  it('keeps command flags when cron line has them', () => {
    const r = executeCommand('crontab 30 18 * 5 3 ps -aef');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('ps -a -e -f');
  });

  it('rejects invalid field', () => {
    const r = executeCommand('crontab 60 18 * 5 3 ps');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('campo inválido');
  });

  it('uses corrected usage text', () => {
    const r = executeCommand('crontab');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('uso: crontab');
    expect(r.stderr).not.toContain('crontad');
  });
});
