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

describe('chattr', () => {
  it('+i marca inmutable y rm queda bloqueado', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/importante.txt`, 'datos');
    const r = executeCommand('chattr +i importante.txt');
    expect(r.exitCode).toBe(0);
    expect(s.getNode(`${HOME}/importante.txt`)?.attributes).toContain('i');
    const rm = executeCommand('rm importante.txt');
    expect(rm.exitCode).toBe(1);
    expect(s.nodeExists(`${HOME}/importante.txt`)).toBe(true);
  });

  it('-i (flag) quita el atributo inmutable', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/a.txt`, 'x');
    executeCommand('chattr +ia a.txt');
    const r = executeCommand('chattr -i a.txt');
    expect(r.exitCode).toBe(0);
    expect(s.getNode(`${HOME}/a.txt`)?.attributes).not.toContain('i');
    expect(s.getNode(`${HOME}/a.txt`)?.attributes).toContain('a');
  });

  it('=a deja solo append-only', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/a.txt`, 'x');
    executeCommand('chattr +i a.txt');
    const r = executeCommand('chattr =a a.txt');
    expect(r.exitCode).toBe(0);
    expect(s.getNode(`${HOME}/a.txt`)?.attributes).toEqual(['a']);
  });

  it('-R aplica recursivo a todo el árbol', () => {
    const s = useTerminalStore.getState();
    s.createDir(`${HOME}/dir`);
    s.createFile(`${HOME}/dir/hijo.txt`, 'x');
    const r = executeCommand('chattr -R +i dir');
    expect(r.exitCode).toBe(0);
    expect(s.getNode(`${HOME}/dir`)?.attributes).toContain('i');
    expect(s.getNode(`${HOME}/dir/hijo.txt`)?.attributes).toContain('i');
  });

  it('archivo inexistente: exit 1', () => {
    const r = executeCommand('chattr +i nope.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No existe el archivo o el directorio');
  });

  it('sin operación o sin archivo: uso exit 1', () => {
    executeCommand('touch a.txt');
    expect(executeCommand('chattr a.txt').exitCode).toBe(1);
    expect(executeCommand('chattr +i').exitCode).toBe(1);
    expect(executeCommand('chattr +i').stderr).toContain('uso:');
  });
});
