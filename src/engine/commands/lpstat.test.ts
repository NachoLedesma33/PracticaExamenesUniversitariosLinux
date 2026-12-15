import { describe, it, expect } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

describe('lpstat', () => {
  it('sin argumentos lista las impresoras', () => {
    useTerminalStore.getState().resetFS();
    const r = executeCommand('lpstat');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('HP_LaserJet_Pro_M404');
    expect(r.stdout).toContain('Epson_L3150');
    expect(r.stdout).toContain('Xerox_WorkCentre');
  });

  it('-p lista las impresoras; -d muestra la predeterminada', () => {
    expect(executeCommand('lpstat -p').stdout).toContain('HP_LaserJet_Pro_M404');
    const d = executeCommand('lpstat -d');
    expect(d.exitCode).toBe(0);
    expect(d.stdout).toContain('system default destination: HP_LaserJet_Pro_M404');
  });

  it('-t informa el scheduler en ejecución', () => {
    const r = executeCommand('lpstat -t');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('scheduler is running');
  });

  it('una opción no soportada da error', () => {
    const r = executeCommand('lpstat -o');
    expect(r.exitCode).toBe(1);
  });
});
