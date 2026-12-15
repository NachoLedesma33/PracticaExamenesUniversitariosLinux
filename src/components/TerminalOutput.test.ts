import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TerminalOutput } from './TerminalOutput';
import type { HistoryEntry } from '../store/slices/historySlice';

function entry(command: string, output = ''): HistoryEntry {
  return { command, output, timestamp: 1, exitCode: 0 };
}

function render(history: HistoryEntry[]): string {
  return renderToStaticMarkup(createElement(TerminalOutput, { entries: history }));
}

describe('TerminalOutput empty feedback', () => {
  it('shows sin salida for empty output', () => {
    const html = render([entry('ls /bin | grep "^m"')]);

    expect(html).toContain('[sin salida]');
  });

  it('no muestra [sin salida] si la entrada siguiente es la respuesta a un prompt -i', () => {
    const html = render([
      entry('rm -i practica.txt', ''),
      entry('', "rm: eliminar 'practica.txt'? s\n"),
    ]);

    expect(html).not.toContain('[sin salida]');
    // renderToStaticMarkup escapa las comillas simples: se aserta sin ellas.
    expect(html).toContain('practica.txt');
    expect(html).toContain('? s');
  });

  it('shows redirigido a archivo for redirect', () => {
    const html = render([entry('sort -k1r ../notas > notaorder')]);

    expect(html).toContain('[redirigido a archivo]');
    expect(html).not.toContain('[sin salida]');
  });

  it('shows nothing for entry without command', () => {
    const html = render([entry('')]);

    expect(html).not.toContain('[sin salida]');
    expect(html).not.toContain('[redirigido a archivo]');
  });

  it('does not show indicator when output present', () => {
    const html = render([entry('echo hola', 'hola\n')]);

    expect(html).not.toContain('[sin salida]');
  });

  it('wraps long lines and scrolls its own container (no horizontal shift on narrow screens)', () => {
    const html = render([entry('echo hola', 'hola\n')]);

    expect(html).toContain('whitespace-pre-wrap');
    expect(html).toContain('overflow-y-auto');
    expect(html).not.toContain('whitespace-pre"');
  });
});
