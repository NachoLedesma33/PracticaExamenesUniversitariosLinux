import { describe, it, expect } from 'vitest';
import { executeCommand } from '../executor';

describe('top', () => {
  it('keeps default output', () => {
    const r = executeCommand('top');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('PID USUARIO');
    expect(r.stdout).toContain('1234 usuario');
    expect(r.stdout).toContain('2345 usuario');
  });

  it('alinea las columnas: RES/VIRT terminan bajo su encabezado', () => {
    const r = executeCommand('top');
    const lines = r.stdout.split('\n').filter((l) => l.includes('usuario'));
    const header = r.stdout.split('\n').find((l) => l.includes('COMANDO')) ?? '';
    const resEnd = header.indexOf('RES') + 3;
    const virtEnd = header.indexOf('VIRT') + 4;
    for (const line of lines) {
      if (line.includes('20348')) expect(line.indexOf('20348') + 5).toBe(virtEnd);
      if (line.includes('10560')) expect(line.indexOf('10560') + 5).toBe(resEnd);
      expect(line).toMatch(/\d:\d{2}\.\d{2} (bash|top|ps|find|vim)/);
    }
    expect(lines.length).toBeGreaterThan(0);
  });

  it('accepts batch mode', () => {
    const r = executeCommand('top -b');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('PID USUARIO');
  });

  it('accepts positive iterations', () => {
    const r = executeCommand('top -n 1');
    const attached = executeCommand('top -n2');

    expect(r.exitCode).toBe(0);
    expect(attached.exitCode).toBe(0);
  });

  it('rejects zero iterations', () => {
    const r = executeCommand('top -n 0');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('iteraciones inválidas');
  });

  it('filters by pid', () => {
    const r = executeCommand('top -p 1234');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('1234 usuario');
    expect(r.stdout).not.toContain('2345 usuario');
  });

  it('rejects invalid pid', () => {
    const invalid = executeCommand('top -p abc');
    const missing = executeCommand('top -p 9999');

    expect(invalid.exitCode).toBe(1);
    expect(invalid.stderr).toContain('PID inválido');
    expect(missing.exitCode).toBe(1);
    expect(missing.stderr).toContain('no encontrado');
  });
});
