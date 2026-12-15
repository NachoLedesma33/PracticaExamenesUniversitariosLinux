import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('kill', () => {
  it('sends SIGKILL with -9', () => {
    const r = executeCommand('kill -9 1234');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('SIGKILL (9)');
    expect(r.stdout).toContain('PID 1234');
  });

  it('sends SIGTERM with -15', () => {
    const r = executeCommand('kill -15 2401');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('SIGTERM (15)');
    expect(r.stdout).toContain('terminado suavemente');
  });

  it('supports SIGSTOP and SIGCONT', () => {
    const stop = executeCommand('kill -19 2401');
    const cont = executeCommand('kill -18 2401');

    expect(stop.exitCode).toBe(0);
    expect(stop.stdout).toContain('SIGSTOP (19)');
    expect(cont.exitCode).toBe(0);
    expect(cont.stdout).toContain('SIGCONT (18)');
  });

  it('uses SIGTERM by default', () => {
    const r = executeCommand('kill 1234');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('SIGTERM (15)');
  });

  it('rejects invalid pid', () => {
    const r = executeCommand('kill -9 abc');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('PID inválido');
  });

  it('PID inexistente: exit 1, sin texto de éxito (F2)', () => {
    const r = executeCommand('kill 99999');

    expect(r.exitCode).toBe(1);
    expect(r.stdout).not.toContain('terminado');
    expect(r.stdout).not.toContain('Se envía');
    expect(r.stderr).toMatch(/No such process/i);
    expect(r.stderr).toContain('99999');
  });

  it('rejects unknown signal', () => {
    const r = executeCommand('kill -7 1234');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('señal desconocida');
  });
});
