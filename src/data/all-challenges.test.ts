import { describe, it, expect, beforeEach } from 'vitest';
import { useTerminalStore } from '../store/useTerminalStore';
import { executeCommand } from '../engine/executor';
import { validateCommand } from '../engine/validation';
import { confirmQueue } from '../engine/expansion';
import { challenges } from './challenges';
import type { Challenge } from '../types';

// Auditoría de totalidad: la solución de CADA ejercicio cargado en la app
// debe completar su propia validación desde su estado inicial.
// Antes de esto, parciales/final/cuerpo principal solo tenían casos puntuales.
beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setCurrentChallenge(null);
  (store as any).clearHistory?.();
  // resetFS no toca cwd/user ni la cola de confirmaciones: sin esto, el
  // estado fugado entre ejercicios contamina a los siguientes.
  store.setCwd('/home/usuario');
  store.setUser('usuario');
  confirmQueue.length = 0;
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
  // Soluciones `cat > archivo` multilínea: en la UI el contenido se carga
  // vía stdin (Ctrl+D); acá se equivale ejecutando la 1ra línea con stdin.
  const catMatch = ch.solutionHint.match(/^cat\s+>\s+\S+\s*\n([\s\S]+)$/);
  if (catMatch) {
    const body = catMatch[1].endsWith('\n') ? catMatch[1] : catMatch[1] + '\n';
    const r = executeCommand(ch.solutionHint.split('\n')[0], { stdin: body });
    return validateCommand(ch.solutionHint, r.exitCode);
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

describe('todos los ejercicios: la solución completa su validación', () => {
  it('cobertura total de bancos cargados', () => {
    expect(challenges.length).toBeGreaterThan(400);
    const ids = challenges.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  for (const ch of challenges) {
    it(`${ch.id} se completa con su solución`, async () => {
      const v = await solve(ch);
      expect(v.passed, v.reason).toBe(true);
    });
  }
});
