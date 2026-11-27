import { describe, it, expect } from 'vitest';
import { executeCommand } from '../executor';

describe('swapoff', () => {
  it('deactivates given device', () => {
    const r = executeCommand('swapoff /dev/sda2');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('swapoff: /dev/sda2 desactivado\n');
  });

  it('rejects missing device', () => {
    const r = executeCommand('swapoff');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('se esperaba dispositivo');
  });

  it('rejects flags', () => {
    const r = executeCommand('swapoff /dev/sda2 -a');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('opción desconocida');
  });
});
