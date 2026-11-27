import { describe, it, expect, beforeEach } from 'vitest';
import { useTerminalStore } from '../../store/useTerminalStore';
import { executeCommand } from '../executor';

const HOME = '/home/usuario';

const permsOf = (path: string) => {
  const perms = useTerminalStore.getState().getNode(path)!.permissions;
  return { owner: perms.owner, group: perms.group };
};

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd(HOME);
});

describe('chown', () => {
  it('changes owner', () => {
    const r = executeCommand('chown root notas.txt');

    expect(r.exitCode).toBe(0);
    expect(permsOf(`${HOME}/notas.txt`).owner).toBe('root');
  });

  it('changes owner:group', () => {
    const r = executeCommand('chown root:root notas.txt');

    expect(r.exitCode).toBe(0);
    expect(permsOf(`${HOME}/notas.txt`)).toEqual({ owner: 'root', group: 'root' });
  });

  it('applies -R recursively', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/sub`);
    store.createFile(`${HOME}/sub/hijo`, 'x');

    const r = executeCommand('chown -R root:root sub');

    expect(r.exitCode).toBe(0);
    expect(permsOf(`${HOME}/sub`)).toEqual({ owner: 'root', group: 'root' });
    expect(permsOf(`${HOME}/sub/hijo`)).toEqual({ owner: 'root', group: 'root' });
  });

  it('rejects unknown owner and group without writing', () => {
    const before = permsOf(`${HOME}/notas.txt`);

    const badOwner = executeCommand('chown inexistente notas.txt');
    const badGroup = executeCommand('chown root:inexistente notas.txt');

    expect(badOwner.exitCode).toBe(1);
    expect(badOwner.stderr).toContain('usuario inválido');
    expect(badGroup.exitCode).toBe(1);
    expect(badGroup.stderr).toContain('grupo inválido');
    expect(permsOf(`${HOME}/notas.txt`)).toEqual(before);
  });

  it('reports missing target', () => {
    const r = executeCommand('chown root noexiste.txt');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No existe el archivo');
  });
});
