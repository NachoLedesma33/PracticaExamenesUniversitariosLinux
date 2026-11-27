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

describe('chgrp', () => {
  it('changes group and preserves owner', () => {
    const r = executeCommand('chgrp root notas.txt');

    expect(r.exitCode).toBe(0);
    expect(permsOf(`${HOME}/notas.txt`)).toEqual({ owner: 'usuario', group: 'root' });
  });

  it('applies -R recursively', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/sub`);
    store.createFile(`${HOME}/sub/hijo`, 'x');

    const r = executeCommand('chgrp -R root sub');

    expect(r.exitCode).toBe(0);
    expect(permsOf(`${HOME}/sub`).group).toBe('root');
    expect(permsOf(`${HOME}/sub/hijo`).group).toBe('root');
  });

  it('rejects unknown group without writing', () => {
    const before = permsOf(`${HOME}/notas.txt`);

    const r = executeCommand('chgrp inexistente notas.txt');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('grupo inválido');
    expect(permsOf(`${HOME}/notas.txt`)).toEqual(before);
  });

  it('reports missing target', () => {
    const r = executeCommand('chgrp root noexiste.txt');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No existe el archivo');
  });
});
