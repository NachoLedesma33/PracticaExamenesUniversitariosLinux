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

describe('split', () => {
  it('-l N divide por líneas con prefijo dado (aa, ab, ac)', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/lineas.txt`, '1\n2\n3\n4\n5\n');
    const r = executeCommand('split -l 2 lineas.txt parte_');
    expect(r.exitCode).toBe(0);
    expect(store.readFile(`${HOME}/parte_aa`)).toBe('1\n2\n');
    expect(store.readFile(`${HOME}/parte_ab`)).toBe('3\n4\n');
    expect(store.readFile(`${HOME}/parte_ac`)).toBe('5\n');
  });

  it('-b N divide por bytes con prefijo x por defecto', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/data.txt`, 'abcdef');
    expect(executeCommand('split -b 3 data.txt').exitCode).toBe(0);
    expect(store.readFile(`${HOME}/xaa`)).toBe('abc');
    expect(store.readFile(`${HOME}/xab`)).toBe('def');
  });

  it('archivo exacto sin parte extra cuando el tamaño divide justo', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/lineas.txt`, '1\n2\n3\n4\n');
    expect(executeCommand('split -l 2 lineas.txt p_').exitCode).toBe(0);
    expect(store.nodeExists(`${HOME}/p_aa`)).toBe(true);
    expect(store.nodeExists(`${HOME}/p_ab`)).toBe(true);
    expect(store.nodeExists(`${HOME}/p_ac`)).toBe(false);
  });

  it('archivo inexistente: exit 1', () => {
    const r = executeCommand('split -l 2 /noexiste123.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('/noexiste123.txt');
  });
});
