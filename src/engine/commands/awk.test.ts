import { describe, it, expect } from 'vitest';
import { executeCommand } from '../executor';

describe('awk', () => {
  it('prints field from stdin', () => {
    const r = executeCommand("echo root x 0 0 | awk '{print $2}'");

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('x\n');
  });

  it('prints multiple fields with commas', () => {
    const r = executeCommand("echo a b c | awk '{print $1, $3}'");

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('a c\n');
  });

  it('prints NF and literals', () => {
    const r = executeCommand('echo uno dos tres | awk \'{print "  " $NF " - " $1}\'');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('  tres - uno\n');
  });

  it('supports field suffixes', () => {
    const r = executeCommand('echo 10 20 30 | awk \'{print $2"%", $1}\'');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('20% 10\n');
  });

  it('rejects missing stdin', () => {
    const r = executeCommand("awk '{print $1}'");

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('entrada estándar');
  });

  it('rejects invalid program', () => {
    const r = executeCommand("echo a | awk '{bad}'");

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('programa inválido');
  });

  it('rejects flags', () => {
    const r = executeCommand("echo a | awk -F: '{print $1}'");

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('opción no soportada');
  });
});
