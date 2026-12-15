import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('jobs', () => {
  it('lists stopped job by default', () => {
    const r = executeCommand('jobs');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('[1]+ Stopped        find / -name *.txt\n');
  });

  it('lists job with pid on -l', () => {
    const r = executeCommand('jobs -l');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('[1]+  456 Stopped        find / -name *.txt\n');
  });

  it('accepts existing job id', () => {
    const r = executeCommand('jobs %1');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('Stopped');
  });

  it('rejects missing job id', () => {
    const r = executeCommand('jobs %9');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('inexistente');
  });

  it('rejects unknown flag', () => {
    const r = executeCommand('jobs -x');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('opción desconocida');
  });
});
