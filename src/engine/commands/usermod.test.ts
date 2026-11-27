import { describe, it, expect, beforeEach } from 'vitest';
import { useTerminalStore } from '../../store/useTerminalStore';
import { executeCommand } from '../executor';

const entry = (name: string) =>
  (useTerminalStore.getState().readFile('/etc/passwd') ?? '')
    .split('\n')
    .find(line => line.startsWith(`${name}:`));

const groupEntry = (name: string) =>
  (useTerminalStore.getState().readFile('/etc/group') ?? '')
    .split('\n')
    .find(line => line.startsWith(`${name}:`));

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

describe('usermod', () => {
  it('changes primary group with -g', () => {
    const r = executeCommand('usermod -g alumnos10 usuario');

    expect(r.exitCode).toBe(0);
    expect(entry('usuario')).toBe('usuario:x:1000:210:Usuario,,,:/home/usuario:/bin/bash');
  });

  it('adds secondary group with -aG', () => {
    const r = executeCommand('usermod -aG curso usuario');

    expect(r.exitCode).toBe(0);
    expect(groupEntry('curso')).toBe('curso:x:500:usuario');
    expect(entry('usuario')).toContain(':1000:1000:');
  });

  it('renames login in passwd, shadow and member lists with -l', () => {
    const r = executeCommand('usermod -l pepe usuario');

    expect(r.exitCode).toBe(0);
    expect(entry('pepe')).toBe('usuario:x:1000:1000:Usuario,,,:/home/usuario:/bin/bash'.replace('usuario:', 'pepe:'));
    expect(entry('usuario')).toBeUndefined();
    expect(shadowEntry('pepe')).toContain('$6$abc');
    expect(groupEntry('usuarios')).toBe('usuarios:x:100:pepe');
  });

  it('changes home and creates directory with -d -m', () => {
    const r = executeCommand('usermod -d /home/nuevo -m usuario');

    expect(r.exitCode).toBe(0);
    expect(entry('usuario')).toContain(':/home/nuevo:/bin/bash');
    expect(useTerminalStore.getState().getNode('/home/nuevo')?.type).toBe('d');
  });

  it('rejects unknown user', () => {
    const r = executeCommand('usermod -g alumnos10 fantasma');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('no existe');
  });
});
