import { describe, it, expect } from 'vitest';
import { executeCommand } from '../executor';

describe('nano (fallback del motor)', () => {
  it('con archivo avisa que es interactivo y lo menciona', () => {
    const r = executeCommand('nano notas.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('nano: editor interactivo');
    expect(r.stdout).toContain('notas.txt');
  });

  it('sin archivo no menciona ninguno', () => {
    const r = executeCommand('nano');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('nano: editor interactivo');
    expect(r.stdout).not.toContain('(archivo:');
  });
});
