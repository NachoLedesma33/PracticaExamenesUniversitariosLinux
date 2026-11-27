import { describe, it, expect } from 'vitest';
import { executeCommand } from '../executor';

describe('nice', () => {
  it('accepts -n N', () => {
    const r = executeCommand('nice -n 15 ./script.sh');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('NI=15');
    expect(r.stdout).toContain('./script.sh');
    expect(r.stdout).toContain('menor prioridad');
  });

  it('accepts attached negative ni as argument', () => {
    const r = executeCommand('nice -20 ./programa');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('NI=-20');
    expect(r.stdout).toContain('mayor prioridad');
  });

  it('accepts attached -nN', () => {
    const r = executeCommand('nice -n5 ./programa');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('NI=5');
  });

  it('defaults to NI=10', () => {
    const r = executeCommand('nice ./programa');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('NI=10');
  });

  it('rejects ni out of range', () => {
    const r = executeCommand('nice -n 20 ./programa');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('fuera de rango');
  });

  it('rejects missing command', () => {
    const r = executeCommand('nice -n 15');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('faltan operandos');
  });
});
