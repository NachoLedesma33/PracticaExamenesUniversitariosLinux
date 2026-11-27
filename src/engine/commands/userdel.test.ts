import { describe, it, expect, beforeEach } from 'vitest';
import { useTerminalStore } from '../../store/useTerminalStore';
import { executeCommand } from '../executor';

const passwdHas = (name: string) =>
  (useTerminalStore.getState().readFile('/etc/passwd') ?? '').includes(`${name}:`);

const shadowHas = (name: string) =>
  (useTerminalStore.getState().readFile('/etc/shadow') ?? '').includes(`${name}:`);

const usuariosLine = () =>
  (useTerminalStore.getState().readFile('/etc/group') ?? '')
    .split('\n')
    .find(line => line.startsWith('usuarios:'));

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setCwd('/home/usuario');
});

describe('userdel', () => {
  it('removes passwd and shadow entries and group member', () => {
    const store = useTerminalStore.getState();
    executeCommand('useradd pepe');
    const groupNode = store.getNode('/etc/group')!;
    store.setNode('/etc/group', {
      ...groupNode,
      content: (groupNode.content ?? '').replace(
        'usuarios:x:100:usuario',
        'usuarios:x:100:usuario,pepe'
      ),
    });

    const r = executeCommand('userdel pepe');

    expect(r.exitCode).toBe(0);
    expect(passwdHas('pepe')).toBe(false);
    expect(shadowHas('pepe')).toBe(false);
    expect(usuariosLine()).toBe('usuarios:x:100:usuario');
  });

  it('removes home directory with -r', () => {
    executeCommand('useradd -m alumno');
    expect(useTerminalStore.getState().getNode('/home/alumno')).not.toBeNull();

    const r = executeCommand('userdel -r alumno');

    expect(r.exitCode).toBe(0);
    expect(useTerminalStore.getState().getNode('/home/alumno')).toBeNull();
  });

  it('preserves home directory without -r', () => {
    executeCommand('useradd -m invitado');

    const r = executeCommand('userdel invitado');

    expect(r.exitCode).toBe(0);
    expect(useTerminalStore.getState().getNode('/home/invitado')?.type).toBe('d');
  });

  it('rejects unknown user', () => {
    const r = executeCommand('userdel fantasma');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('no existe');
  });
});
