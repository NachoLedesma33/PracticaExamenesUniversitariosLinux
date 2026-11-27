import { describe, it, expect, beforeEach } from 'vitest';
import { groups } from './groups';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('groups', () => {
  it('shows root groups', () => {
    const result = groups.execute(['root'], []);

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toBe('root : root\n');
  });

  it('uses current user without arguments', () => {
    const result = groups.execute([], []);

    expect(result.stdout).toBe('usuario : usuarios\n');
  });

  it('includes secondary group membership', () => {
    const store = useTerminalStore.getState();
    const node = store.getNode('/etc/group')!;
    store.setNode('/etc/group', {
      ...node,
      content: `${node.content ?? ''}seguridad:x:1001:usuario\n`,
    });

    const result = groups.execute(['usuario'], []);

    expect(result.stdout).toBe('usuario : usuarios seguridad\n');
  });

  it('reports unknown user', () => {
    const result = groups.execute(['fantasma'], []);

    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain('no such user');
  });
});
