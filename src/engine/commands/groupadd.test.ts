import { describe, it, expect, beforeEach } from 'vitest';
import { useTerminalStore } from '../../store/useTerminalStore';
import { executeCommand } from '../executor';

const groupEntry = (name: string) =>
  (useTerminalStore.getState().readFile('/etc/group') ?? '')
    .split('\n')
    .find(line => line.startsWith(`${name}:`));

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setCwd('/home/usuario');
});

describe('groupadd', () => {
  it('creates group with explicit gid', () => {
    const r = executeCommand('groupadd -g 830 alumnos');

    expect(r.exitCode).toBe(0);
    expect(groupEntry('alumnos')).toBe('alumnos:x:830:');
  });

  it('accepts attached gid', () => {
    const r = executeCommand('groupadd -g830 seguridad');

    expect(r.exitCode).toBe(0);
    expect(groupEntry('seguridad')).toBe('seguridad:x:830:');
  });

  it('assigns next gid automatically', () => {
    const r = executeCommand('groupadd proyecto');

    expect(r.exitCode).toBe(0);
    expect(groupEntry('proyecto')).toBe('proyecto:x:501:');
  });

  it('rejects duplicate group', () => {
    const r = executeCommand('groupadd curso');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('ya existe');
    expect((useTerminalStore.getState().readFile('/etc/group') ?? '').match(/^curso:/gm)).toHaveLength(1);
  });
});
