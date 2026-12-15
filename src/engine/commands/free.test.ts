import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('free', () => {
  it('sin flags muestra Mem y Swap en KiB', () => {
    const r = executeCommand('free');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('Mem:');
    expect(r.stdout).toContain('16328248');
    expect(r.stdout).toContain('Swap:');
    expect(r.stdout).toContain('2097152');
  });

  it('-m convierte a megabytes', () => {
    const r = executeCommand('free -m');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain(String(Math.round(16328248 / 1024)));
  });

  it('-g convierte a gigabytes', () => {
    const r = executeCommand('free -g');
    const r0 = executeCommand('free');
    void r0;
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain(String(Math.round(16328248 / (1024 * 1024))));
  });

  it('-b muestra bytes exactos', () => {
    const r = executeCommand('free -b');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain(String(16328248 * 1024));
  });

  it('-t agrega la línea Total (mem+swap)', () => {
    const r = executeCommand('free -t');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain(`Total:            ${16328248 + 2097152}`);
  });

  it('-s N repite el bloque N veces', () => {
    const r = executeCommand('free -s 2');
    expect(r.exitCode).toBe(0);
    expect(r.stdout.split('Mem:').length - 1).toBe(2);
  });
});
