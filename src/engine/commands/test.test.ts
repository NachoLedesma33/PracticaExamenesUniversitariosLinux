import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('test / [ en terminal', () => {
  it('[ -f ] existente e inexistente', () => {
    expect(executeCommand('[ -f /etc/passwd ]').exitCode).toBe(0);
    expect(executeCommand('[ -f /noexiste ]').exitCode).toBe(1);
    expect(executeCommand('test -d /tmp').exitCode).toBe(0);
  });

  it('-z / -n con comillas vacias y valor', () => {
    expect(executeCommand('[ -z "" ]').exitCode).toBe(0);
    expect(executeCommand('[ -n "" ]').exitCode).toBe(1);
    expect(executeCommand('[ -n "x" ]').exitCode).toBe(0);
    expect(executeCommand('[ -z "x" ]').exitCode).toBe(1);
  });

  it('enteros, incluidos negativos', () => {
    expect(executeCommand('[ 5 -gt 3 ]').exitCode).toBe(0);
    expect(executeCommand('[ -3 -lt 0 ]').exitCode).toBe(0);
    expect(executeCommand('[ 5 -eq 5 ]').exitCode).toBe(0);
    expect(executeCommand('[ 5 -ne 5 ]').exitCode).toBe(1);
  });

  it('cadenas con < > escapados y =', () => {
    expect(executeCommand('[ a \\< b ]').exitCode).toBe(0);
    expect(executeCommand('[ b \\< a ]').exitCode).toBe(1);
    expect(executeCommand('[ "a" = a ]').exitCode).toBe(0);
    expect(executeCommand('[ a != b ]').exitCode).toBe(0);
  });

  it('negacion, alias -a y sticky -k', () => {
    expect(executeCommand('[ ! -f /noexiste ]').exitCode).toBe(0);
    expect(executeCommand('[ -a /etc/passwd ]').exitCode).toBe(0);
    expect(executeCommand('[ -a /noexiste ]').exitCode).toBe(1);
    expect(executeCommand('[ -k /tmp ]').exitCode).toBe(0);
    expect(executeCommand('[ -k /etc/passwd ]').exitCode).toBe(1);
  });

  it('precedencia: -a liga mas fuerte que -o', () => {
    // true -o (false -a false) = true; agrupando al reves daria false
    expect(executeCommand('[ -n x -o -n "" -a -n "" ]').exitCode).toBe(0);
  });

  it('parentesis agrupan', () => {
    expect(executeCommand('[ ( -f /noexiste -o -n x ) -a -z "" ]').exitCode).toBe(0);
    expect(executeCommand('[ ( -f /noexiste -o -z "x" ) -a -z "" ]').exitCode).toBe(1);
  });

  it('sin ] final: exit 2 con mensaje', () => {
    const r = executeCommand('[ -f /etc/passwd');
    expect(r.exitCode).toBe(2);
    expect(r.stderr).toContain('cierre');
  });

  it('-N verdadero cuando mtime > atime', () => {
    const store = useTerminalStore.getState() as any;
    const n = store.getNode('/home/usuario/datos.txt');
    n.atime = (n.mtime ?? Date.now()) - 1000;
    expect(executeCommand('[ -N /home/usuario/datos.txt ]').exitCode).toBe(0);
  });
});
