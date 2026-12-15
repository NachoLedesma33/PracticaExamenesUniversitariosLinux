import { describe, it, expect } from 'vitest';
import { executeCommand } from '../executor';

// La limpieza visual la hace la UI al ver el comando; el motor no imprime nada.
describe('clear', () => {
  it('sin salida y exit 0', () => {
    const r = executeCommand('clear');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('');
    expect(r.stderr).toBe('');
  });
});
