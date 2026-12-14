import { describe, it, expect } from 'vitest';
import { challenges } from './challenges';

// Guardia anti-duplicados: ningún par de ejercicios puede compartir la
// consigna (normalizada) ni —en respuestas de texto sustantivas— la solución.
// Los drills deliberados (mismo template, distinto parámetro: otro intervalo,
// otro campo de vmstat, meses distintos en crontab) NO comparten ni consigna
// ni solución textual completa, por eso pasan esta guardia.
// Excepciones conscientes:
// - Respuestas cortas ('cd /', 'FALSO', 'ls'...): ejercicios introductorios
//   distintos pueden compartir la respuesta trivial.
// - validationType 'script': sh2-02 mejora el menú de sh2-01 y reusa su
//   código a propósito.
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

function paresDuplicados(clave: (c: (typeof challenges)[number]) => string | null): string[] {
  const vistos = new Map<string, string>();
  const pares: string[] = [];
  for (const c of challenges) {
    const k = clave(c);
    if (k === null) continue;
    const previo = vistos.get(k);
    if (previo) pares.push(`${previo} <-> ${c.id}`);
    else vistos.set(k, c.id);
  }
  return pares;
}

describe('sin ejercicios duplicados', () => {
  it('ids únicos', () => {
    const ids = challenges.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('ninguna consigna repetida (normalizada)', () => {
    expect(paresDuplicados((c) => norm(c.instruction))).toEqual([]);
  });

  it('ninguna solución de texto sustantiva repetida', () => {
    expect(
      paresDuplicados((c) => {
        if (c.validationType === 'script') return null;
        const sol = norm(c.solutionHint);
        return sol.length > 40 ? sol : null;
      }),
    ).toEqual([]);
  });
});
