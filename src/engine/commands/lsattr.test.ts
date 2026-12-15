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

describe('lsattr', () => {
  it('archivo sin atributos: guiones con e (extents) en pos. 14', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/a.txt`, 'x');
    const r = executeCommand('lsattr a.txt');
    expect(r.exitCode).toBe(0);
    const line = r.stdout.trim();
    expect(line.endsWith(' a.txt')).toBe(true);
    expect(line[14]).toBe('e');
    expect(line.startsWith('----')).toBe(true);
  });

  it('tras chattr +i muestra i en posición 4; +a en posición 1', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/a.txt`, 'x');
    executeCommand('chattr +ia a.txt');
    const line = executeCommand('lsattr a.txt').stdout.trim();
    expect(line[1]).toBe('a');
    expect(line[4]).toBe('i');
  });

  it('sin argumentos lista las entradas del cwd', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/uno.txt`, 'x');
    s.createFile(`${HOME}/dos.txt`, 'y');
    const r = executeCommand('lsattr');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain(' uno.txt');
    expect(r.stdout).toContain(' dos.txt');
  });

  it('-R recorre subdirectorios', () => {
    const s = useTerminalStore.getState();
    s.createDir(`${HOME}/dir`);
    s.createFile(`${HOME}/dir/hijo.txt`, 'x');
    const r = executeCommand('lsattr -R dir');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('hijo.txt');
  });

  it('inexistente tras uno válido: conserva stdout previo y exit 1', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/a.txt`, 'x');
    const r = executeCommand('lsattr a.txt nope.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stdout).toContain('a.txt');
    expect(r.stderr).toContain('No existe el archivo o el directorio');
  });
});
