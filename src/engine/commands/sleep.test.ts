import { describe, it, expect } from 'vitest';
import { executeCommand } from '../executor';

describe('sleep', () => {
  it('intervalo válido: exit 0 sin salida', () => {
    const r = executeCommand('sleep 5');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('');
  });

  it('acepta sufijos y decimales', () => {
    expect(executeCommand('sleep 1.5').exitCode).toBe(0);
    expect(executeCommand('sleep 2m').exitCode).toBe(0);
    expect(executeCommand('sleep 1h').exitCode).toBe(0);
    expect(executeCommand('sleep 0').exitCode).toBe(0);
  });

  it('varios intervalos válidos: exit 0', () => {
    expect(executeCommand('sleep 1 2').exitCode).toBe(0);
  });

  it('un intervalo inválido entre válidos: exit 1 (no solo mira el primero)', () => {
    const r = executeCommand('sleep 1 abc');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain("inválido 'abc'");
  });

  it('sin intervalo: exit 1', () => {
    const r = executeCommand('sleep');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('falta el intervalo');
  });

  it('formato inválido: exit 1', () => {
    expect(executeCommand('sleep 1x').exitCode).toBe(1);
    expect(executeCommand('sleep abc').exitCode).toBe(1);
    expect(executeCommand('sleep -1').exitCode).toBe(1);
  });
});
