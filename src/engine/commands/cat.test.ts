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

describe('cat', () => {
  it('muestra el contenido de un archivo', () => {
    const r = executeCommand('cat notas.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('Apuntes');
  });

  it('-n numera las líneas', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/lineas.txt`, 'uno\ndos\ntres\n');
    const r = executeCommand('cat -n lineas.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('     1  uno\n     2  dos\n     3  tres\n');
  });

  it('concatena varios archivos en orden', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/a1.txt`, 'AAA\n');
    store.createFile(`${HOME}/a2.txt`, 'BBB\n');
    const r = executeCommand('cat a1.txt a2.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('AAA\nBBB\n');
  });

  it('lee stdin desde un pipe (también con -n)', () => {
    expect(executeCommand('echo hola | cat').stdout).toBe('hola\n');
    expect(executeCommand('echo hola | cat -n').stdout).toBe('     1  hola\n');
  });

  it('sin archivos ni stdin: exit 0 sin salida', () => {
    const r = executeCommand('cat');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('');
  });
});
