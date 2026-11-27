import { describe, it, expect } from 'vitest';
import { executeCommand } from '../executor';

describe('kill', () => {
  it('sends SIGKILL with -9', () => {
    const r = executeCommand('kill -9 1234');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('SIGKILL (9)');
    expect(r.stdout).toContain('PID 1234');
  });

  it('sends SIGTERM with -15', () => {
    const r = executeCommand('kill -15 5678');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('SIGTERM (15)');
    expect(r.stdout).toContain('terminado suavemente');
  });

  it('supports SIGSTOP and SIGCONT', () => {
    const stop = executeCommand('kill -19 5678');
    const cont = executeCommand('kill -18 5678');

    expect(stop.exitCode).toBe(0);
    expect(stop.stdout).toContain('SIGSTOP (19)');
    expect(cont.exitCode).toBe(0);
    expect(cont.stdout).toContain('SIGCONT (18)');
  });

  it('uses SIGTERM by default', () => {
    const r = executeCommand('kill 1234');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('SIGTERM (15)');
  });

  it('rejects invalid pid', () => {
    const r = executeCommand('kill -9 abc');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('PID inválido');
  });

  it('rejects unknown signal', () => {
    const r = executeCommand('kill -7 1234');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('señal desconocida');
  });
});
