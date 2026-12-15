import { describe, it, expect } from 'vitest';
import { executeCommand } from '../executor';

describe('exit', () => {
  it('sin argumento: logout y exit 0', () => {
    const r = executeCommand('exit');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('logout\n');
  });

  it('con argumento numérico ese es el código de salida', () => {
    const r = executeCommand('exit 3');
    expect(r.exitCode).toBe(3);
    expect(r.stdout).toBe('logout\n');
  });

  it('argumento no numérico: error exit 1 sin logout', () => {
    const r = executeCommand('exit abc');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('no es un número válido');
    expect(r.stdout).toBe('');
  });
});
