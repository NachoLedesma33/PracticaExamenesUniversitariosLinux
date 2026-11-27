import { describe, it, expect } from 'vitest';
import { executeCommand } from '../executor';

describe('read', () => {
  it('returns prompt with -p', () => {
    const r = executeCommand('read -p "Texto: " var');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('Texto: ');
  });

  it('returns empty output for plain variable', () => {
    const r = executeCommand('read var');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('');
  });

  it('accepts stdin without error', () => {
    const r = executeCommand('echo entrada | read var');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('');
    expect(r.stderr).toBe('');
  });

  it('rejects missing variable', () => {
    const r = executeCommand('read');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('nombre de variable');
  });

  it('rejects unknown flag', () => {
    const r = executeCommand('read -x var');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('opción desconocida');
  });
});
