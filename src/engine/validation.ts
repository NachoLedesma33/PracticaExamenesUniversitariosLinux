import type { ValidationResult, Challenge } from '../types';
import { useTerminalStore, type StoreType } from '../store/useTerminalStore';
import { executeCommand } from './executor';
import { validateSemantically } from './semantic-validator';
import { semanticTextMatch } from './semantic-text';
import { validateWithAI } from './ai-validator';
import { runScriptText } from './script/interpreter';

function normalise(s: string): string {
  return s.replace(/\s+/g, ' ').replace(/"/g, '').replace(/'/g, '').trim();
}

function getAIConfig() {
  try {
    const stored = localStorage.getItem('ai-validator-config');
    if (stored) return JSON.parse(stored);
  } catch {
    return { enabled: false, provider: 'openai', apiKey: '', model: 'gpt-4o-mini' };
  }
  return { enabled: false, provider: 'openai', apiKey: '', model: 'gpt-4o-mini' };
}

async function validateByText(input: string, challenge: Challenge): Promise<string | null> {
  const trimmed = input.trim().toLowerCase();
  const solution = challenge.solutionHint.trim().toLowerCase();

  // L1: Regex
  if (challenge.expectedCommandRegex) {
    challenge.expectedCommandRegex.lastIndex = 0;
    if (challenge.expectedCommandRegex.test(trimmed)) return null;
  }

  // L2: Semantic text matching
  const semantic = semanticTextMatch(trimmed, solution);
  if (semantic.matched) return null;

  // L3: AI validator (if configured)
  const aiConfig = getAIConfig();
  if (aiConfig.enabled) {
    const aiResult = await validateWithAI(
      trimmed, aiConfig, challenge.instruction, challenge.solutionHint, 'text',
    );
    if (aiResult?.match) return null;
    if (aiResult?.feedback) {
      return `Casi! ${aiResult.feedback}`;
    }
  }

  // Fallback with best effort feedback
  if (semantic.confidence > 0.3) {
    const pct = Math.round(semantic.confidence * 100);
    return `Tu respuesta es parcialmente correcta (${pct}%). ${semantic.feedback || 'Revisá los conceptos clave.'}`;
  }

  if (challenge.expectedCommandRegex) return 'La respuesta no coincide con el patrón esperado.';

  if (trimmed === solution) return null;

  const words = solution.split(/\s+/);
  const matchedWords = words.filter(w => trimmed.includes(w));
  if (matchedWords.length >= Math.ceil(words.length * 0.6)) return null;

  return 'La respuesta no es correcta. Revisá la solución o pedí una pista.';
}

async function validateByCommand(input: string, challenge: Challenge, exitCode?: number): Promise<string | null> {
  const trimmed = input.trim();
  const solution = challenge.solutionHint.trim();

  // L1: Regex + semantic validator (current logic)
  if (challenge.expectedCommandRegex) {
    challenge.expectedCommandRegex.lastIndex = 0;
    if (!challenge.expectedCommandRegex.test(trimmed)) {
      if (exitCode === 0) {
        const semantic = validateSemantically(trimmed, challenge);
        if (semantic) {
          if (semantic.matched) return null;
          if (semantic.feedback) return semantic.feedback;
        }

        // L2: AI validator for commands (if configured)
        const aiConfig = getAIConfig();
        if (aiConfig.enabled) {
          const aiResult = await validateWithAI(
            trimmed, aiConfig, challenge.instruction, solution, 'command',
          );
          if (aiResult?.match) return null;
          if (aiResult?.feedback) {
            return aiResult.feedback;
          }
        }

        return 'ignore';
      }
      return `El comando no coincide con el patrón esperado.`;
    }
    return null;
  }

  if (normalise(trimmed) === normalise(solution)) return null;

  const userResult = executeCommand(trimmed);
  if (userResult.exitCode !== 0) {
    return `El comando falló: ${userResult.stderr || 'error desconocido'}.`;
  }

  const solutionResult = executeCommand(solution);
  const userOut = (userResult.stdout + userResult.stderr).trim();
  const solOut = (solutionResult.stdout + solutionResult.stderr).trim();

  // L2: AI for output comparison (if configured)
  const aiConfig = getAIConfig();
  if (aiConfig.enabled && userOut && solOut && userOut !== solOut) {
    const aiResult = await validateWithAI(
      trimmed, aiConfig, challenge.instruction, solution, 'command',
    );
    if (aiResult?.match) return null;
  }

  if (userOut && solOut && userOut === solOut) return null;

  return 'El comando no produce la salida esperada.';
}

function validateByScript(input: string, challenge: Challenge, store: StoreType): string | null {
  if (challenge.forbidRead && /\bread\b/.test(input)) {
    return 'La consigna prohíbe leer por teclado: no uses `read`.';
  }
  const r = runScriptText(input, {
    scriptName: 'script.sh',
    args: challenge.scriptArgs ?? [],
    inputQueue: challenge.scriptInput ?? [],
  });
  const expectedExit = challenge.expectedExitCode ?? 0;
  if (r.exitCode !== expectedExit) {
    return `El script terminó con código ${r.exitCode} (esperado ${expectedExit}). ${r.stderr.trim()}`.trim();
  }
  const expectedList = challenge.expectedStdout === undefined
    ? []
    : Array.isArray(challenge.expectedStdout) ? challenge.expectedStdout : [challenge.expectedStdout];
  for (const exp of expectedList) {
    if (!r.stdout.includes(exp)) {
      return `Salida inesperada. Se esperaba que contenga "${exp}".\nObtuviste:\n${r.stdout.trim() || '(sin salida)'}`;
    }
  }
  if (challenge.expectedStdoutRegex) {
    challenge.expectedStdoutRegex.lastIndex = 0;
    if (!challenge.expectedStdoutRegex.test(r.stdout)) {
      return `Salida inesperada. No coincide con el patrón esperado.\nObtuviste:\n${r.stdout.trim() || '(sin salida)'}`;
    }
  }
  if (challenge.validateState) {
    const stateErr = challenge.validateState(store);
    if (stateErr) return stateErr;
  }
  return null;
}

function validateByState(store: StoreType, challenge: Challenge): string | null {
  if (!challenge.validateState) return null;
  return challenge.validateState(store);
}

function getLastErrorDetail(): string | null {
  const history = useTerminalStore.getState().history;
  for (let i = history.length - 1; i >= 0; i--) {
    const entry = history[i];
    if (entry.exitCode === 0) break;
    const detail = (entry.output || '').trim();
    if (detail) return detail;
  }
  return null;
}

export async function validateCommand(input: string, exitCode?: number): Promise<ValidationResult> {
  const store = useTerminalStore.getState();
  const challenge = store.getCurrentChallenge();
  if (!challenge) return { passed: false, reason: 'No hay un ejercicio activo.' };

  const cmd = input.trim();
  if (!cmd) return { passed: false, reason: 'No escribiste ningún comando.' };

  const result: ValidationResult = { passed: false };

  if (challenge.validationType === 'text') {
    const txtErr = await validateByText(cmd, challenge);
    if (txtErr) { result.reason = txtErr; return result; }
    result.passed = true;
    return result;
  }

  if (challenge.validationType === 'script') {
    const scriptErr = validateByScript(cmd, challenge, store);
    if (scriptErr) { result.reason = scriptErr; return result; }
    result.passed = true;
    return result;
  }

  if (challenge.validationType === 'command' || challenge.validationType === 'both') {
    if (exitCode === undefined) {
      result.reason = 'Ejecutá el comando en la terminal antes de validar.';
      return result;
    }

    const cmdErr = await validateByCommand(cmd, challenge, exitCode);
    if (cmdErr === 'ignore') {
      return { passed: false, ignored: true };
    }
    if (cmdErr) {
      result.reason = cmdErr;
      return result;
    }
  }

  if (challenge.validationType === 'state' || challenge.validationType === 'both') {
    if (exitCode !== undefined && exitCode !== 0) {
      const detail = getLastErrorDetail();
      result.reason = detail
        ? `El comando falló: ${detail}`
        : 'El comando falló. Revisá la salida de la terminal.';
      return result;
    }

    if (challenge.validationType === 'state' && challenge.commands.length > 0) {
      // La entrada puede ser compuesta (`b=... && export b`, `find ... ; userdel x`):
      // alcanza con que algún segmento ejecute un comando del ejercicio.
      const names = cmd.split(/&&|\|\||;/).map((seg) => {
        let s = seg.trim();
        while (/^[A-Za-z_][A-Za-z0-9_]*=\S*\s+/.test(s)) s = s.replace(/^[A-Za-z_][A-Za-z0-9_]*=\S*\s+/, '');
        if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(s)) return '';
        return s.split(/\s+/)[0] ?? '';
      }).filter(Boolean);
      if (!names.some((n) => challenge.commands.includes(n))) {
        result.reason = `El comando "${names[0] ?? cmd.split(/\s/)[0]}" no está relacionado con este ejercicio. Probá con: ${challenge.commands.join(', ')}.`;
        return result;
      }
    }

    const stateErr = validateByState(store, challenge);
    if (stateErr) {
      result.reason = stateErr;
      return result;
    }
  }

  result.passed = true;
  return result;
}

export function revalidateCurrentChallenge(): ValidationResult {
  const store = useTerminalStore.getState();
  const challenge = store.getCurrentChallenge();
  if (!challenge) return { passed: false, reason: 'No hay un ejercicio activo.' };
  if (challenge.validationType !== 'state') return { passed: false };

  const stateErr = validateByState(store, challenge);
  return { passed: stateErr === null, reason: stateErr || undefined };
}
