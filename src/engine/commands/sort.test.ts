import { describe, it, expect, beforeEach } from 'vitest';
import { sortCmd } from './sort';
import { useTerminalStore } from '../../store/useTerminalStore';

const HOME = '/home/usuario';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setCwd(HOME);
});

describe('sort', () => {
  it('parses attached numeric reverse key -k1nr', () => {
    useTerminalStore.getState().createFile(`${HOME}/notas`,
      '85 apellido\n75 gonzalez\n90 martinez\n60 lopez\n55 perez\n');

    const result = sortCmd.execute(['notas'], ['-k1nr']);

    expect(result.exitCode).toBe(0);
    expect(result.stdout.trim().split('\n').map(l => l.split(' ')[1]))
      .toEqual(['martinez', 'apellido', 'gonzalez', 'lopez', 'perez']);
  });

  it('parses attached key -k2', () => {
    useTerminalStore.getState().createFile(`${HOME}/datos`, 'b 2\na 1\nc 3\n');

    const result = sortCmd.execute(['datos'], ['-k2']);

    expect(result.stdout.trim().split('\n')).toEqual(['a 1', 'b 2', 'c 3']);
  });

  it('parses -k flag with value in args', () => {
    useTerminalStore.getState().createFile(`${HOME}/datos`, 'x 10\ny 2\nz 1\n');

    const result = sortCmd.execute(['datos', '2n'], ['-k']);

    expect(result.stdout.trim().split('\n')).toEqual(['z 1', 'y 2', 'x 10']);
  });

  it('keeps stable order on equal keys', () => {
    useTerminalStore.getState().createFile(`${HOME}/datos`, 'b 1\na 1\nc 1\n');

    const result = sortCmd.execute(['datos'], ['-k1n']);

    expect(result.stdout.trim().split('\n')).toEqual(['a 1', 'b 1', 'c 1']);
  });
});
