import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('bg', () => {
  it('resumes current job by default', () => {
    const r = executeCommand('bg');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('[1]+ find / -name *.txt &\n');
  });

  it('resumes job %1', () => {
    const r = executeCommand('bg %1');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('find / -name *.txt &');
  });

  it('accepts numeric job id', () => {
    const r = executeCommand('bg 1');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('[1]+');
  });

  it('rejects missing job id', () => {
    const r = executeCommand('bg %9');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('inexistente');
  });

  it('rejects unknown flag', () => {
    const r = executeCommand('bg -x');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('opción desconocida');
  });
});
