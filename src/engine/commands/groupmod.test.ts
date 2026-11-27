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

describe('groupmod', () => {
  it('renames group preserving gid and members', () => {
    const store = useTerminalStore.getState();
    const node = store.getNode('/etc/group')!;
    store.setNode('/etc/group', {
      ...node,
      content: (node.content ?? '').replace('alumnos10:x:210:', 'alumnos10:x:210:usuario'),
    });

    const r = executeCommand('groupmod -n curso10 alumnos10');

    expect(r.exitCode).toBe(0);
    expect(groupEntry('curso10')).toBe('curso10:x:210:usuario');
    expect(groupEntry('alumnos10')).toBeUndefined();
  });

  it('changes gid', () => {
    const r = executeCommand('groupmod -g 830 curso');

    expect(r.exitCode).toBe(0);
    expect(groupEntry('curso')).toBe('curso:x:830:');
  });

  it('accepts attached gid', () => {
    const r = executeCommand('groupmod -g830 curso');

    expect(r.exitCode).toBe(0);
    expect(groupEntry('curso')).toBe('curso:x:830:');
  });

  it('rejects unknown group', () => {
    const r = executeCommand('groupmod -n nuevo fantasma');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('no existe');
  });

  it('rejects duplicate name', () => {
    const r = executeCommand('groupmod -n curso alumnos10');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('ya existe');
    expect(groupEntry('alumnos10')).toBe('alumnos10:x:210:');
  });
});
