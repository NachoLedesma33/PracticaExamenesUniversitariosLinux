import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('fg', () => {
  it('resumes current job by default', () => {
    const r = executeCommand('fg');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('find / -name *.txt\n');
  });

  it('resumes job %1', () => {
    const r = executeCommand('fg %1');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('find / -name *.txt');
  });

  it('accepts numeric job id', () => {
    const r = executeCommand('fg 1');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('find / -name *.txt\n');
  });

  it('rejects missing job id', () => {
    const r = executeCommand('fg %9');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('inexistente');
  });

  it('rejects unknown flag', () => {
    const r = executeCommand('fg -x');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('opción desconocida');
  });
});
