import { describe, it, expect } from 'vitest';
import { executeCommand } from '../executor';

// El handler es el fallback del motor (scripts/tests): la apertura interactiva
// real la hace la UI vía detectEditorCommand.
describe('gedit (fallback del motor)', () => {
  it('con archivo avisa que es interactivo y lo menciona', () => {
    const r = executeCommand('gedit notas.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('gedit: editor interactivo');
    expect(r.stdout).toContain('notas.txt');
  });

  it('sin archivo no menciona ninguno', () => {
    const r = executeCommand('gedit');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('gedit: editor interactivo');
    expect(r.stdout).not.toContain('(archivo:');
  });
});
