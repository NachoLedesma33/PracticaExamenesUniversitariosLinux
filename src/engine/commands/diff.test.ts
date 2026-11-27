import { describe, it, expect, beforeEach } from 'vitest';
import { diff } from './diff';
import { useTerminalStore } from '../../store/useTerminalStore';

const HOME = '/home/usuario';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setCwd(HOME);
});

describe('diff', () => {
  it('returns empty output for identical files', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/a.txt`, 'a\nb\n');
    store.createFile(`${HOME}/b.txt`, 'a\nb\n');

    const result = diff.execute(['a.txt', 'b.txt'], []);

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toBe('');
  });

  it('reports changed line with c', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/a.txt`, 'a\nb\n');
    store.createFile(`${HOME}/b.txt`, 'a\nc\n');

    const result = diff.execute(['a.txt', 'b.txt'], []);

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toContain('2c2');
    expect(result.stdout).toContain('< b');
    expect(result.stdout).toContain('> c');
  });

  it('reports added line with a', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/a.txt`, 'a\n');
    store.createFile(`${HOME}/b.txt`, 'a\nb\n');

    const result = diff.execute(['a.txt', 'b.txt'], []);

    expect(result.stdout).toContain('1a2');
    expect(result.stdout).toContain('> b');
  });

  it('reports deleted line with d', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/a.txt`, 'a\nb\n');
    store.createFile(`${HOME}/b.txt`, 'a\n');

    const result = diff.execute(['a.txt', 'b.txt'], []);

    expect(result.stdout).toContain('2d1');
    expect(result.stdout).toContain('< b');
  });

  it('reports missing file', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/a.txt`, 'a\n');

    const result = diff.execute(['a.txt', 'no.txt'], []);

    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain('No existe');
  });
});
