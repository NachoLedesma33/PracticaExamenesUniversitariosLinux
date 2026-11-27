import { describe, it, expect } from 'vitest';
import { executeCommand } from '../executor';

describe('renice', () => {
  it('changes priority with positive ni', () => {
    const r = executeCommand('renice 5 5678');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('5678 (process ID) old priority 10, new priority 5\n');
  });

  it('accepts negative ni as argument', () => {
    const r = executeCommand('renice -20 7124');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('new priority -20');
  });

  it('normalizes leading plus', () => {
    const r = executeCommand('renice +2 123');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('new priority 2');
  });

  it('rejects ni out of range', () => {
    const r = executeCommand('renice 20 123');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('fuera de rango');
  });

  it('rejects invalid pid', () => {
    const r = executeCommand('renice 5 abc');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('PID inválido');
  });

  it('rejects missing pid', () => {
    const r = executeCommand('renice 5');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('PID inválido');
  });
});
