import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('swapoff', () => {
  it('deactivates given device (default active swap /dev/sda3)', () => {
    const r = executeCommand('swapoff /dev/sda3');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('swapoff: /dev/sda3 desactivado\n');
  });

  it('rejects a device that is not active', () => {
    const r = executeCommand('swapoff notas.txt');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('no está activado');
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
