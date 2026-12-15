import { describe, it, expect } from 'vitest';
import { ansiWrap, parseAnsi, resolveColor, stripAnsi } from './ansi';

describe('ansiWrap / stripAnsi', () => {
  it('envuelve con el código SGR y reset', () => {
    expect(ansiWrap('hola', '01;31')).toBe('\x1b[01;31mhola\x1b[0m');
  });

  it('stripAnsi devuelve el texto plano exacto', () => {
    const colored = `${ansiWrap('ho', '01;31')}la ${ansiWrap('chau', '32')}`;
    expect(stripAnsi(colored)).toBe('hola chau');
    expect(stripAnsi('sin códigos')).toBe('sin códigos');
  });
});

describe('resolveColor (semántica GNU --color)', () => {
  it('--color=never siempre apaga, incluso en terminal', () => {
    expect(resolveColor(['--color=never'], { color: true }, true)).toBe(false);
  });

  it('--color=always siempre prende, incluso sin terminal', () => {
    expect(resolveColor(['--color=always'], { color: false }, false)).toBe(true);
    expect(resolveColor(['--color'], undefined, false)).toBe(true);
    expect(resolveColor(['--color=always'], undefined, true)).toBe(true);
  });

  it('--color=auto prende solo con ctx.color', () => {
    expect(resolveColor(['--color=auto'], { color: true }, false)).toBe(true);
    expect(resolveColor(['--color=auto'], { color: false }, true)).toBe(false);
    expect(resolveColor(['--color=auto'], undefined, true)).toBe(false);
  });

  it('sin flag: manda defaultAuto + ctx.color', () => {
    expect(resolveColor([], { color: true }, true)).toBe(true);
    expect(resolveColor([], { color: true }, false)).toBe(false);
    expect(resolveColor([], { color: false }, true)).toBe(false);
    expect(resolveColor([], undefined, true)).toBe(false);
  });

  it('la última flag --color gana', () => {
    expect(resolveColor(['--color=never', '--color=always'], undefined, true)).toBe(true);
    expect(resolveColor(['--color=always', '--color=never'], { color: true }, true)).toBe(false);
  });
});

describe('parseAnsi', () => {
  it('texto sin escapes: un solo segmento sin estilo', () => {
    expect(parseAnsi('hola mundo')).toEqual([{ text: 'hola mundo' }]);
  });

  it('SGR rojo bold + reset', () => {
    const segs = parseAnsi('\x1b[01;31mhola\x1b[0m mundo');
    expect(segs).toEqual([
      { text: 'hola', bold: true, fg: 'var(--color-terminal-red)' },
      { text: ' mundo' },
    ]);
  });

  it('verde exacto y magenta del tema', () => {
    const segs = parseAnsi('\x1b[32mok\x1b[0m \x1b[35mmag\x1b[0m');
    expect(segs[0]).toEqual({ text: 'ok', fg: 'var(--color-terminal-green)' });
    expect(segs[1]).toEqual({ text: ' ' });
    expect(segs[2]).toEqual({ text: 'mag', fg: 'var(--color-terminal-magenta)' });
  });

  it('reset en el medio vuelve al estilo base y fusiona iguales', () => {
    const segs = parseAnsi('\x1b[31ma\x1b[0mb\x1b[31mc\x1b[0md');
    expect(segs.map((s) => s.text)).toEqual(['a', 'b', 'c', 'd']);
    expect(segs[1]!.fg).toBeUndefined();
    expect(segs[3]!.fg).toBeUndefined();
  });

  it('color 256 y truecolor se convierten a rgb()', () => {
    expect(parseAnsi('\x1b[38;5;196mx\x1b[0m')[0]!.fg).toBe('rgb(255,0,0)');
    expect(parseAnsi('\x1b[38;2;1;2;3mx\x1b[0m')[0]!.fg).toBe('rgb(1,2,3)');
  });

  it('secuencias no SGR se descartan sin romper el texto', () => {
    expect(parseAnsi('\x1b[2Ktexto\x1b[H!')).toEqual([{ text: 'texto!' }]);
  });
});
