import { describe, it, expect, beforeEach } from 'vitest';
import { passwd } from './passwd';
import { commandRegistry } from './index';
import { useTerminalStore } from '../../store/useTerminalStore';

const shadowEntry = (name: string) =>
  (useTerminalStore.getState().readFile('/etc/shadow') ?? '')
    .split('\n')
    .find(line => line.startsWith(`${name}:`));

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('passwd', () => {
  it('updates shadow hash for current user', () => {
    const result = passwd.execute([], []);

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain('contraseña actualizada correctamente');
    expect(shadowEntry('usuario')).toBe('usuario:$6$simulado$...:19700:0:99999:7:::');
  });

  it('updates shadow hash for given user', () => {
    const result = passwd.execute(['root'], []);

    expect(result.exitCode).toBe(0);
    expect(shadowEntry('root')).toBe('root:$6$simulado$...:19700:0:99999:7:::');
  });

  it('rejects unknown user', () => {
    const before = useTerminalStore.getState().readFile('/etc/shadow');

    const result = passwd.execute(['fantasma'], []);

    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain('no existe');
    expect(useTerminalStore.getState().readFile('/etc/shadow')).toBe(before);
  });

  it('is registered in the command registry', () => {
    expect(commandRegistry['passwd']?.name).toBe('passwd');
  });
});
