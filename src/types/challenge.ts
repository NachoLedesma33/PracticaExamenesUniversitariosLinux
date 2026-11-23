export interface Challenge {
  id: string;
  instruction: string;
  hint?: string;
  /** Pistas progresivas específicas del ejercicio (una por intento). */
  hints?: string[];
  solutionHint: string;
  executionCommand?: string;
  expectedOutput?: string;
  initialState?: (store: any) => void;
  validationType: 'command' | 'state' | 'both' | 'text';
  expectedCommandRegex?: RegExp;
  validateState?: (store: any) => string | null;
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
