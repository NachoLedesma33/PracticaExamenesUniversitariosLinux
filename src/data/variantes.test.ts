import { describe, it, expect, beforeEach } from 'vitest';
import { useTerminalStore } from '../store/useTerminalStore';
import { validateCommand } from '../engine/validation';
import { runScriptText } from '../engine/script/interpreter';
import { VARIANTE_CHALLENGES } from './variantes';
import type { Challenge } from '../types';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setCurrentChallenge(null);
  (store as any).clearHistory?.();
});

function loadChallenge(ch: Challenge) {
  const store = useTerminalStore.getState();
  store.importChallenges([ch]);
  store.setCurrentChallenge(ch.id);
  if (ch.initialState) ch.initialState(store as any);
  return store;
}

async function solve(ch: Challenge) {
  loadChallenge(ch);
  return validateCommand(ch.solutionHint);
}

describe('variantes de parcial (scripts completos)', () => {
  it('tiene ids únicos y 22 variantes', () => {
    const ids = VARIANTE_CHALLENGES.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBe(22);
  });

  it('cada script corre sin comandos no encontrados ni errores internos', () => {
    const problems: string[] = [];
    for (const ch of VARIANTE_CHALLENGES) {
      loadChallenge(ch);
      const r = runScriptText(ch.solutionHint, {
        scriptName: 'script.sh',
        args: ch.scriptArgs ?? [],
        inputQueue: [...(ch.scriptInput ?? [])],
      });
      if (r.stderr.includes('comando no encontrado')) {
        problems.push(`${ch.id}: comando no encontrado -> ${r.stderr.split('\n')[0]}`);
      }
      if (r.stderr.includes('error interno')) {
        problems.push(`${ch.id}: error interno -> ${r.stderr.split('\n')[0]}`);
      }
      if (r.stderr.includes('bucle infinito')) problems.push(`${ch.id}: bucle infinito`);
    }
    if (problems.length) throw new Error('\n' + problems.join('\n'));
    expect(problems).toEqual([]);
  });

  for (const ch of VARIANTE_CHALLENGES) {
    it(`${ch.id} se completa con su solución`, async () => {
      const v = await solve(ch);
      expect(v.passed, v.reason).toBe(true);
    });
  }
});
