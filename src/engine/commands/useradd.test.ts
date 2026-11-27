import { describe, it, expect, beforeEach } from 'vitest';
import { useTerminalStore } from '../../store/useTerminalStore';
import { executeCommand } from '../executor';

const passwdEntry = (name: string) =>
  (useTerminalStore.getState().readFile('/etc/passwd') ?? '')
    .split('\n')
    .find(line => line.startsWith(`${name}:`));

const shadowHas = (name: string) =>
  (useTerminalStore.getState().readFile('/etc/shadow') ?? '').includes(`${name}:`);

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setCwd('/home/usuario');
});

describe('useradd', () => {
  it('creates passwd and shadow entries with next uid', () => {
    const r = executeCommand('useradd pepe');

    expect(r.exitCode).toBe(0);
    expect(passwdEntry('pepe')).toBe('pepe:x:1001:1000::/home/pepe:/bin/bash');
    expect(shadowHas('pepe')).toBe(true);
    expect(useTerminalStore.getState().getNode('/home/pepe')).toBeNull();
  });

  it('creates home directory with -m', () => {
    const r = executeCommand('useradd -m alumno');

    expect(r.exitCode).toBe(0);
    expect(passwdEntry('alumno')).toContain(':/home/alumno:/bin/bash');
    expect(useTerminalStore.getState().getNode('/home/alumno')?.type).toBe('d');
  });

  it('honors -u UID and -g GRUPO', () => {
    const store = useTerminalStore.getState();
    const groupNode = store.getNode('/etc/group')!;
    store.setNode('/etc/group', {
      ...groupNode,
      content: `${groupNode.content ?? ''}gru50:x:830:\n`,
    });

    const r = executeCommand('useradd -u 710 -g gru50 usuario20');

    expect(r.exitCode).toBe(0);
    expect(passwdEntry('usuario20')).toBe('usuario20:x:710:830::/home/usuario20:/bin/bash');
  });

  it('accepts attached -u710 -g=root', () => {
    const r = executeCommand('useradd -u710 -g=root usuario30');

    expect(r.exitCode).toBe(0);
    expect(passwdEntry('usuario30')).toBe('usuario30:x:710:0::/home/usuario30:/bin/bash');
  });

  it('rejects duplicate user', () => {
    const first = executeCommand('useradd pepe');
    const second = executeCommand('useradd pepe');

    expect(first.exitCode).toBe(0);
    expect(second.exitCode).toBe(1);
    expect(second.stderr).toContain('ya existe');
    expect((useTerminalStore.getState().readFile('/etc/passwd') ?? '').match(/^pepe:/gm)).toHaveLength(1);
  });
});
