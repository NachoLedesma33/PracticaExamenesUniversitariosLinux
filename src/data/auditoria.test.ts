import { describe, it, expect, beforeEach } from 'vitest';
import { useTerminalStore } from '../store/useTerminalStore';
import { executeCommand } from '../engine/executor';
import { validateCommand } from '../engine/validation';
import { AUDITORIA_CHALLENGES } from './auditoria';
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
  if (ch.validationType === 'script') {
    return validateCommand(ch.solutionHint);
  }
  const r = executeCommand(ch.solutionHint);
  let exitCode = r.exitCode;
  const store = useTerminalStore.getState() as any;
  if (store.pendingConfirm) {
    const r2 = executeCommand('s');
    exitCode = r2.exitCode;
  }
  return validateCommand(ch.solutionHint, exitCode);
}

async function solveWrong(ch: Challenge) {
  loadChallenge(ch);
  const wrong = 'echo respuesta-incorrecta-xyz';
  if (ch.validationType === 'script') {
    return validateCommand(wrong);
  }
  const r = executeCommand(wrong);
  return validateCommand(wrong, r.exitCode);
}

describe('ejercicios de auditoría (F0–F10)', () => {
  it('tiene ids únicos y la cantidad esperada', () => {
    const ids = AUDITORIA_CHALLENGES.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThanOrEqual(80);
  });

  for (const ch of AUDITORIA_CHALLENGES) {
    it(`${ch.id} se completa con su solución`, async () => {
      const v = await solve(ch);
      expect(v.passed, v.reason).toBe(true);
    });

    it(`${ch.id} rechaza una respuesta incorrecta`, async () => {
      const v = await solveWrong(ch);
      expect(v.passed).toBe(false);
    });
  }
});
