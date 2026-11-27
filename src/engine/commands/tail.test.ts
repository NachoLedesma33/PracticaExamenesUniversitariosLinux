import { describe, it, expect, beforeEach } from 'vitest';
import { tail } from './tail';
import { useTerminalStore } from '../../store/useTerminalStore';

const HOME = '/home/usuario';
const first = (n: number) => Array.from({ length: n }, (_, i) => `linea${i + 1}`).join('\n') + '\n';
const last = (n: number, total = 12) => first(n).split('\n').filter(Boolean)
  .map(line => `linea${total - n + Number(line.slice(5))}`).join('\n') + '\n';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setCwd(HOME);
  store.createFile(`${HOME}/datos.txt`, first(12));
});

describe('tail', () => {
  it('defaults to ten lines', () => {
    const result = tail.execute(['datos.txt'], []);

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toBe(last(10));
  });

  it('supports -n with separate value', () => {
    const result = tail.execute(['3', 'datos.txt'], ['-n']);

    expect(result.stdout).toBe(last(3));
  });

  it('supports attached -n3', () => {
    const result = tail.execute(['datos.txt'], ['-n3']);

    expect(result.stdout).toBe(last(3));
  });

  it('supports -3 as arg', () => {
    const result = tail.execute(['-3', 'datos.txt'], []);

    expect(result.stdout).toBe(last(3));
  });

  it('supports stdin with attached count', () => {
    const result = tail.execute([], ['-n2'], first(12));

    expect(result.stdout).toBe(last(2));
  });
});
