import { describe, it, expect, beforeEach } from 'vitest';
import { cmp } from './cmp';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
  store.createFile('/home/usuario/a.txt', 'hola\n');
  store.createFile('/home/usuario/b.txt', 'holaX\n');
});

describe('cmp', () => {
  it('identical files: no output, exit 0', () => {
    const r = cmp.execute(['a.txt', 'a.txt'], []);
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('');
  });

  it('different files: reports first differing byte', () => {
    const r = cmp.execute(['a.txt', 'b.txt'], []);
    expect(r.exitCode).toBe(1);
    expect(r.stdout).toContain('byte 5');
  });

  it('-l lists every differing byte with octal values', () => {
    const r = cmp.execute(['a.txt', 'b.txt'], ['-l']);
    expect(r.exitCode).toBe(1);
    // byte 5: '\n' (012 octal) vs 'X' (130 octal); then EOF on a.txt
    expect(r.stdout).toContain('5 12 130');
    expect(r.stdout).toContain('EOF on a.txt after byte 5');
  });

  it('-l with same-length files lists all differences', () => {
    const store = useTerminalStore.getState();
    store.createFile('/home/usuario/c.txt', 'ab');
    store.createFile('/home/usuario/d.txt', 'xy');
    const r = cmp.execute(['c.txt', 'd.txt'], ['-l']);
    expect(r.exitCode).toBe(1);
    expect(r.stdout).toContain('1 141 170');
    expect(r.stdout).toContain('2 142 171');
  });

  it('missing file fails', () => {
    const r = cmp.execute(['noexiste.txt', 'b.txt'], ['-l']);
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('no se puede abrir');
  });
});
