import type { StoreType } from '../store/useTerminalStore';

export interface Challenge {
  id: string;
  instruction: string;
  hint?: string;
  /** Pistas progresivas específicas del ejercicio (una por intento). */
  hints?: string[];
  solutionHint: string;
  executionCommand?: string;
  expectedOutput?: string;
  initialState?: (store: StoreType) => void;
  validationType: 'command' | 'state' | 'both' | 'text' | 'script';
  /** Solo para validationType 'script': argumentos posicionales ($1...) de la corrida de validación. */
  scriptArgs?: string[];
  /** Solo para 'script': líneas que consume `read` durante la validación. */
  scriptInput?: string[];
  /** 'script': la salida (stdout) debe contener este texto (o cada uno si es arreglo). */
  expectedStdout?: string | string[];
  expectedStdoutRegex?: RegExp;
  /** 'script': código de salida esperado (default: 0). */
  expectedExitCode?: number;
  /** 'script': si la consigna prohíbe interactive input, se rechaza cualquier `read`. */
  forbidRead?: boolean;
  expectedCommandRegex?: RegExp;
  validateState?: (store: StoreType) => string | null;
  commands: string[];
  category: string;
  difficulty: 'fácil' | 'medio' | 'difícil';
  generated?: boolean;
}

export interface ChallengeResult {
  challengeId: string;
  completed: boolean;
  attempts: number;
  lastError?: string;
  completedAt?: number;
}

export interface ValidationResult {
  passed: boolean;
  reason?: string;
  ignored?: boolean;
}
