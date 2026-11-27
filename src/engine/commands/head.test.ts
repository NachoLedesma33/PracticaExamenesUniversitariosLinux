import { describe, it, expect, beforeEach } from 'vitest';
import { head } from './head';
import { useTerminalStore } from '../../store/useTerminalStore';

const HOME = '/home/usuario';
const first = (n: number) => Array.from({ length: n }, (_, i) => `linea${i + 1}`).join('\n') + '\n';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setCwd(HOME);
  store.createFile(`${HOME}/datos.txt`, first(12));
});

describe('head', () => {
  it('defaults to ten lines', () => {
    const result = head.execute(['datos.txt'], []);

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toBe(first(10));
  });

  it('supports -n with separate value', () => {
    const result = head.execute(['3', 'datos.txt'], ['-n']);

    expect(result.stdout).toBe(first(3));
  });

  it('supports attached -n3', () => {
    const result = head.execute(['datos.txt'], ['-n3']);

    expect(result.stdout).toBe(first(3));
  });

  it('supports -3 as arg', () => {
    const result = head.execute(['-3', 'datos.txt'], []);

    expect(result.stdout).toBe(first(3));
  });

  it('supports stdin with attached count', () => {
    const result = head.execute([], ['-n2'], first(12));

    expect(result.stdout).toBe(first(2));
  });
});
