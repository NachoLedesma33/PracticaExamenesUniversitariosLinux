import { describe, it, expect } from 'vitest';
import { executeCommand } from '../executor';

describe('ps', () => {
  it('keeps default output', () => {
    const r = executeCommand('ps');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('  PID TTY   TIME     CMD\n 1234 pts/0 00:00:01 bash\n 2345 pts/0 00:00:00 ps\n');
  });

  it('keeps long output with -l', () => {
    const r = executeCommand('ps -l');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('F S');
    expect(r.stdout).toContain('UID');
    expect(r.stdout).toContain('PPID');
    expect(r.stdout).toContain('WCHAN');
    expect(r.stdout).toContain('NI');
  });

  it('returns full output with -aef', () => {
    const r = executeCommand('ps -aef');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('UID');
    expect(r.stdout).toContain('PPID');
    expect(r.stdout).toContain('ps -aef');
  });

  it('returns full output with -ef', () => {
    const r = executeCommand('ps -ef');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('PPID');
    expect(r.stdout).toContain('usuario');
  });

  it('returns full output with aux', () => {
    const r = executeCommand('ps aux');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('VSZ');
    expect(r.stdout).toContain('RSS');
    expect(r.stdout).toContain('COMMAND');
  });

  it('alinea columnas en aux y -ef: el borde derecho de PID/VSZ coincide con el encabezado', () => {
    const aux = executeCommand('ps aux');
    const [auxHeader, ...auxRows] = aux.stdout.trim().split('\n');
    const vszEnd = auxHeader.indexOf('VSZ') + 3;
    const pidEnd = auxHeader.indexOf('PID') + 3;
    for (const row of auxRows) {
      expect(row.indexOf('51200') + 5).toBe(vszEnd);
      const m = row.match(/\b(\d{1,4})\s+0\.\d/);
      expect(m).not.toBeNull();
      expect(row.indexOf(m![1]) + m![1].length).toBe(pidEnd);
    }

    const ef = executeCommand('ps -ef');
    const [efHeader, ...efRows] = ef.stdout.trim().split('\n');
    const efPidEnd = efHeader.indexOf('PID') + 3;
    const efPpidEnd = efHeader.indexOf('PPID') + 4;
    for (const row of efRows) {
      const parts = row.trim().split(/\s+/);
      // UID PID PPID ...: PID y PPID terminan en la misma columna en todas las filas
      const pidTok = parts[1];
      const ppidTok = parts[2];
      expect(row.indexOf(pidTok, 1) + pidTok.length).toBe(efPidEnd);
      expect(row.indexOf(ppidTok, row.indexOf(pidTok) + pidTok.length) + ppidTok.length).toBe(efPpidEnd);
    }
  });
});
