import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('export', () => {
  it('sin argumentos lista el entorno con declare -x', () => {
    const r = executeCommand('export');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('declare -x HOME="/home/usuario"');
    expect(r.stdout).toContain('declare -x USER="usuario"');
  });

  it('export -p lista igual', () => {
    const r = executeCommand('export -p');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('declare -x');
  });

  it('export NOMBRE=valor asigna y queda visible en echo y env', () => {
    const r = executeCommand('export X=uno');
    expect(r.exitCode).toBe(0);
    expect(executeCommand('echo $X').stdout).toBe('uno\n');
    expect(executeCommand('env').stdout).toContain('X=uno');
  });

  it('export NOMBRE marca una variable ya asignada', () => {
    executeCommand('MI_VAR="Hola mundo"');
    const r = executeCommand('export MI_VAR');
    expect(r.exitCode).toBe(0);
    expect(executeCommand('env').stdout).toContain('MI_VAR=Hola mundo');
    expect(executeCommand('export').stdout).toContain('MI_VAR="Hola mundo"');
  });

  it('export NOMBRE inexistente la crea vacía y exportable', () => {
    const r = executeCommand('export NUEVA_VAR');
    expect(r.exitCode).toBe(0);
    expect(executeCommand('env').stdout).toContain('NUEVA_VAR=');
  });

  it('identificador inválido: exit 1 sin asignar', () => {
    const r = executeCommand('export 1X=valor');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('no es un identificador válido');
    expect(useTerminalStore.getState().shellVars?.['1X']).toBeUndefined();
  });

  it('export -n desmarca la variable de la sesión', () => {
    executeCommand('export TMP=si');
    expect(executeCommand('env').stdout).toContain('TMP=si');
    executeCommand('export -n TMP');
    expect(executeCommand('env').stdout).not.toContain('TMP=si');
  });
});
