import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('history', () => {
  it('sin historial: salida vacía (no un salto de línea suelto)', () => {
    const r = executeCommand('history');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('');
  });

  it('numera las entradas del historial', () => {
    const s = useTerminalStore.getState();
    s.addToHistory({ command: 'ls -la', output: '', timestamp: 1, exitCode: 0 });
    s.addToHistory({ command: 'echo hola', output: 'hola', timestamp: 2, exitCode: 0 });
    const r = executeCommand('history');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('ls -la');
    expect(r.stdout).toContain('echo hola');
    expect(r.stdout).toMatch(/1\s+ls -la/);
    expect(r.stdout).toMatch(/2\s+echo hola/);
  });
});
