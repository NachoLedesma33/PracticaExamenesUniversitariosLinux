import { describe, it, expect } from 'vitest';
import { bashCodeModeFor, tokenizeBashLine, type HighlightSegment } from './highlight';

const kinds = (segs: HighlightSegment[]) => segs.map((s) => s.kind);
const texts = (segs: HighlightSegment[]) => segs.map((s) => s.text);

describe('bashCodeModeFor', () => {
  it('contenido con shebang abre en modo código aunque no sea .sh', () => {
    expect(bashCodeModeFor('#!/bin/bash\necho hola', '/home/usuario/script')).toBe(true);
    expect(bashCodeModeFor('#!/bin/sh\necho hola', '/tmp/x.txt')).toBe(true);
  });

  it('extensión .sh abre en modo código aunque no tenga shebang', () => {
    expect(bashCodeModeFor('echo hola', '/home/usuario/run.sh')).toBe(true);
    expect(bashCodeModeFor('', '/home/usuario/run.SH')).toBe(true);
  });

  it('texto plano sin shebang ni .sh no abre en modo código', () => {
    expect(bashCodeModeFor('notas de clase', '/home/usuario/notas.txt')).toBe(false);
    expect(bashCodeModeFor('', '/home/usuario/notas.txt')).toBe(false);
    expect(bashCodeModeFor('# un comentario no es shebang', '/home/usuario/notas.txt')).toBe(false);
  });
});

describe('tokenizeBashLine', () => {
  it('primera línea con #! es shebang completo', () => {
    expect(tokenizeBashLine('#!/bin/bash', true)).toEqual([{ text: '#!/bin/bash', kind: 'shebang' }]);
  });

  it('#! fuera de la primera línea es comentario', () => {
    expect(kinds(tokenizeBashLine('#!/bin/bash', false))).toEqual(['comment']);
  });

  it('comentario de línea completa y comentario al final tras espacio', () => {
    expect(kinds(tokenizeBashLine('# esto es un comentario', false))).toEqual(['comment']);
    const segs = tokenizeBashLine('echo hola # saludo', false);
    expect(segs[segs.length - 1]).toEqual({ text: '# saludo', kind: 'comment' });
    expect(segs[0].text).toBe('echo hola ');
  });

  it('# pegado a una palabra o dentro de un string no abre comentario', () => {
    const word = tokenizeBashLine('echo a#b', false);
    expect(kinds(word)).not.toContain('comment');
    const str = tokenizeBashLine('echo "#no comentario"', false);
    expect(kinds(str)).not.toContain('comment');
    expect(str.some((s) => s.kind === 'string' && s.text.includes('#no comentario'))).toBe(true);
  });

  it('keywords en posición de comando se resaltan', () => {
    expect(kinds(tokenizeBashLine('if [ -f x ]; then', false))).toContain('keyword');
    const segs = tokenizeBashLine('for f in *.txt; do', false);
    expect(texts(segs.filter((s) => s.kind === 'keyword'))).toEqual(['for', 'in', 'do']);
    const w = tokenizeBashLine('while read l; do echo "$l"; done', false);
    expect(texts(w.filter((s) => s.kind === 'keyword'))).toEqual(['while', 'do', 'done']);
  });

  it('una keyword como argumento no se resalta (echo if)', () => {
    const segs = tokenizeBashLine('echo if for while', false);
    expect(kinds(segs)).not.toContain('keyword');
  });

  it('variables $NOMBRE, ${NOMBRE}, $1 y especiales', () => {
    const segs = tokenizeBashLine('echo $HOME ${USER} $1 $@', false);
    expect(texts(segs.filter((s) => s.kind === 'variable'))).toEqual(['$HOME', '${USER}', '$1', '$@']);
  });

  it('variables dentro de comillas dobles parten el string', () => {
    const segs = tokenizeBashLine('echo "hola $USER!"', false);
    expect(segs).toEqual([
      { text: 'echo ', kind: 'plain' },
      { text: '"hola ', kind: 'string' },
      { text: '$USER', kind: 'variable' },
      { text: '!"', kind: 'string' },
    ]);
  });

  it('strings simples y dobles; comilla escapada no cierra el string', () => {
    expect(tokenizeBashLine("echo 'hola $USER'", false).some((s) => s.kind === 'string' && s.text === "'hola $USER'")).toBe(true);
    const dq = tokenizeBashLine('echo "dijo \\"hola\\""', false);
    expect(dq.some((s) => s.kind === 'string' && s.text === '"dijo \\"hola\\""')).toBe(true);
  });

  it('números puros son number; alfanuméricos quedan plain', () => {
    const segs = tokenizeBashLine('sleep 42', false);
    expect(segs).toContainEqual({ text: '42', kind: 'number' });
    const word = tokenizeBashLine('echo abc123', false);
    expect(kinds(word)).not.toContain('number');
  });

  it('los segmentos siempre reconstruyen la línea exacta', () => {
    const lines = [
      '#!/bin/bash',
      'if [ "$1" = "-h" ]; then echo "uso: $0" >&2; exit 1; fi',
      "for f in *.txt; do cp \"$f\" \"$f.bak\"; done # fin",
      'echo $HOME ${PATH} $$ $# $? end\\',
      'case $x in a) echo uno;; *) echo otro;; esac',
    ];
    lines.forEach((line, idx) => {
      expect(texts(tokenizeBashLine(line, idx === 0)).join('')).toBe(line);
    });
  });
});
