import { describe, it, expect } from 'vitest';
import { executeCommand } from '../executor';

describe('vi/vim (fallback del motor)', () => {
  it('vi con archivo avisa que es interactivo y lo menciona', () => {
    const r = executeCommand('vi notas.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('vi: editor interactivo');
    expect(r.stdout).toContain('notas.txt');
  });

  it('vim usa su propio nombre en el mensaje', () => {
    const r = executeCommand('vim notas.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('vim: editor interactivo');
    expect(r.stdout).toContain('notas.txt');
  });

  it('sin archivo no menciona ninguno', () => {
    const r = executeCommand('vi');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('vi: editor interactivo');
    expect(r.stdout).not.toContain('(archivo:');
  });
});
