import { describe, it, expect, beforeEach } from 'vitest';
import { wc } from './wc';
import { useTerminalStore } from '../../store/useTerminalStore';

const HOME = '/home/usuario';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setCwd(HOME);
  store.createFile(`${HOME}/datos.txt`, 'a b\nc d\n');
});

describe('wc', () => {
  it('counts lines only with -l', () => {
    const result = wc.execute(['datos.txt'], ['-l']);

    expect(result.exitCode).toBe(0);
    expect(result.stdout.trim().split(/\s+/)).toEqual(['2']);
  });

  it('counts words from stdin with -w', () => {
    const result = wc.execute([], ['-w'], 'uno dos tres');

    expect(result.stdout.trim().split(/\s+/)).toEqual(['3']);
  });

  it('counts chars only with -c', () => {
    const result = wc.execute(['datos.txt'], ['-c']);

    expect(result.stdout.trim().split(/\s+/)).toEqual(['8']);
  });

  it('alinea nombres: rutas y total arrancan en la misma columna', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/big.txt`, 'x'.repeat(150000));

    const result = wc.execute(['datos.txt', 'big.txt'], []);

    const [datos, big, total] = result.stdout.replace(/\n$/, '').split('\n');
    expect(datos.indexOf('datos.txt')).toBe(big.indexOf('big.txt'));
    expect(total.indexOf('total')).toBe(datos.indexOf('datos.txt'));
  });

  it('keeps canonical column order with multiple flags', () => {
    const result = wc.execute(['datos.txt'], ['-w', '-l']);

    expect(result.stdout.trim().split(/\s+/)).toEqual(['2', '4']);
  });

  it('keeps totals with multiple files', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/otro.txt`, 'c\n');

    const result = wc.execute(['datos.txt', 'otro.txt'], ['-l']);

    expect(result.stdout.trim().split('\n').map(l => l.trim().split(/\s+/)[0])).toEqual(['2', '1', '3']);
  });

  it('keeps default three columns', () => {
    const result = wc.execute(['datos.txt'], []);

    expect(result.stdout.trim().split(/\s+/)).toEqual(['2', '4', '8']);
  });
});
