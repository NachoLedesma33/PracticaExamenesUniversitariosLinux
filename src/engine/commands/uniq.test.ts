import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

const HOME = '/home/usuario';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd(HOME);
  store.createFile(`${HOME}/dup.txt`, 'a\na\nb\nb\nb\nc\n');
});

describe('uniq', () => {
  it('colapsa líneas consecutivas repetidas', () => {
    const r = executeCommand('uniq dup.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('a\nb\nc\n');
  });

  it('-c antepone el conteo', () => {
    const r = executeCommand('uniq -c dup.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('      2 a\n      3 b\n      1 c\n');
  });

  it('-d deja solo las repetidas; -u solo las únicas', () => {
    expect(executeCommand('uniq -d dup.txt').stdout).toBe('a\nb\n');
    expect(executeCommand('uniq -u dup.txt').stdout).toBe('c\n');
  });

  it('funciona sobre stdin en un pipe', () => {
    expect(executeCommand('cat dup.txt | uniq').stdout).toBe('a\nb\nc\n');
  });

  it('archivo inexistente y directorio: exit 1', () => {
    const store = useTerminalStore.getState();
    expect(executeCommand('uniq /noexiste123.txt').exitCode).toBe(1);
    store.createDir(`${HOME}/carpeta`);
    const dir = executeCommand('uniq carpeta');
    expect(dir.exitCode).toBe(1);
    expect(dir.stderr).toContain('Es un directorio');
  });
});
