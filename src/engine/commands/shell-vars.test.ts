import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

const HOME = '/home/usuario';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd(HOME);
});

describe('asignaciones en la línea de comandos', () => {
  it('X=valor persiste para comandos siguientes', () => {
    const r = executeCommand('X=uno');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('');
    expect(executeCommand('echo $X').stdout).toBe('uno\n');
  });

  it('valor entrecomillado con espacios se guarda entero', () => {
    executeCommand('MI_VAR="Hola mundo"');
    expect(executeCommand('echo $MI_VAR').stdout).toBe('Hola mundo\n');
    expect(useTerminalStore.getState().shellVars?.MI_VAR).toBe('Hola mundo');
  });

  it('múltiples asignaciones en una línea', () => {
    executeCommand('A=1 B=2');
    expect(executeCommand('echo $A$B').stdout).toBe('12\n');
  });

  it('el valor puede referenciar variables existentes', () => {
    executeCommand('X=$HOME/docs');
    expect(executeCommand('echo $X').stdout).toBe(`${HOME}/docs\n`);
  });

  it('FOO=bar env aplica FOO solo durante env y luego revierte', () => {
    const during = executeCommand('FOO=bar env');
    expect(during.exitCode).toBe(0);
    expect(during.stdout).toContain('FOO=bar');
    expect(executeCommand('env').stdout).not.toContain('FOO=bar');
    expect(useTerminalStore.getState().shellVars?.FOO).toBeUndefined();
  });

  it('el prefijo restaura el valor previo si la variable ya existía', () => {
    executeCommand('FOO=original');
    const during = executeCommand('FOO=temporal env');
    expect(during.stdout).toContain('FOO=temporal');
    expect(executeCommand('echo $FOO').stdout).toBe('original\n');
  });

  it('FOO=bar echo no rompe el comando y no persiste', () => {
    const r = executeCommand('FOO=bar echo hola');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('hola\n');
    expect(useTerminalStore.getState().shellVars?.FOO).toBeUndefined();
  });

  it('asignación combinada con && y programas siguientes', () => {
    const r = executeCommand('X=ok && echo $X');
    expect(r.exitCode).toBe(0);
    expect(useTerminalStore.getState().shellVars?.X).toBe('ok');
  });
});
