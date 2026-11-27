import { describe, it, expect, beforeEach } from 'vitest';
import { id } from './id';
import { useTerminalStore } from '../../store/useTerminalStore';
import { executeCommand } from '../executor';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('id', () => {
  it('shows root identity', () => {
    const result = id.execute(['root'], []);

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toBe('uid=0(root) gid=0(root) groups=0(root)\n');
  });

  it('uses current user without arguments', () => {
    const result = id.execute([], []);

    expect(result.stdout).toBe('uid=1000(usuario) gid=1000(usuarios) groups=1000(usuarios)\n');
  });

  it('reports primary group from useradd -g', () => {
    const store = useTerminalStore.getState();
    const groupNode = store.getNode('/etc/group')!;
    store.setNode('/etc/group', {
      ...groupNode,
      content: `${groupNode.content ?? ''}gru50:x:830:\n`,
    });
    executeCommand('useradd -u 710 -g gru50 usuario20');

    const result = id.execute(['usuario20'], []);

    expect(result.stdout).toBe('uid=710(usuario20) gid=830(gru50) groups=830(gru50)\n');
  });

  it('includes secondary groups', () => {
    const store = useTerminalStore.getState();
    const groupNode = store.getNode('/etc/group')!;
    store.setNode('/etc/group', {
      ...groupNode,
      content: `${groupNode.content ?? ''}seguridad:x:1001:usuario\n`,
    });

    const result = id.execute(['usuario'], []);

    expect(result.stdout).toBe('uid=1000(usuario) gid=1000(usuarios) groups=1000(usuarios),1001(seguridad)\n');
  });

  it('reports unknown user', () => {
    const result = id.execute(['fantasma'], []);

    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain('no such user');
  });
});
