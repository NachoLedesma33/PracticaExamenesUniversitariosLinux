import { describe, it, expect } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

describe('cal', () => {
  it('sin argumentos muestra el mes actual (reloj real, igual que date)', () => {
    useTerminalStore.getState().resetFS();
    const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const now = new Date();
    const r = executeCommand('cal');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain(`${MONTHS[now.getMonth()]} ${now.getFullYear()}`);
    expect(r.stdout).toContain('Mo Tu We Th Fr Sa Su');
  });

  it('cal mes año respeta lo pedido (febrero 2024 bisiesto)', () => {
    const r = executeCommand('cal 2 2024');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('February 2024');
    expect(r.stdout).not.toContain('June 2026');
    expect(r.stdout).toMatch(/29/);
    // 1 de febrero de 2024 fue jueves: primera semana con huecos iniciales
    expect(r.stdout).toMatch(/^\s+1\s+2\s+3\s+4$/m);
  });

  it('acepta el nombre del mes en inglés', () => {
    const r = executeCommand('cal feb 2024');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('February 2024');
    const r2 = executeCommand('cal September 2026');
    expect(r2.stdout).toContain('September 2026');
  });

  it('cal año lista los 12 meses', () => {
    const r = executeCommand('cal 2025');
    expect(r.exitCode).toBe(0);
    for (const m of ['January 2025', 'June 2025', 'December 2025']) {
      expect(r.stdout).toContain(m);
    }
  });

  it('mes inválido: exit 1', () => {
    const r = executeCommand('cal 13 2026');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('mes inválido');
    const r0 = executeCommand('cal 0 2026');
    expect(r0.exitCode).toBe(1);
  });

  it('argumentos no numéricos: exit 1', () => {
    expect(executeCommand('cal abc').exitCode).toBe(1);
    expect(executeCommand('cal 2 abc').exitCode).toBe(1);
    expect(executeCommand('cal 1 2 3').exitCode).toBe(1);
  });
});
