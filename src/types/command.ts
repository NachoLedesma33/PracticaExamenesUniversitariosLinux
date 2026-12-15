export interface ParsedCommand {
  raw: string;
  name: string;
  args: string[];
  flags: string[];
  /** true si el arg venía entrecomillado (suprime glob) */
  argQuoted?: boolean[];
  redirect?: {
    type: '>' | '>>';
    target: string;
  };
  inputRedirect?: string;
  stderrRedirect?: { type: '>' | '>>'; target: string } | 'merge';
}

export interface CommandOutput {
  stdout: string;
  stderr: string;
  exitCode: number;
  simulatedOutput?: string;
}

/** Contexto de ejecución que el executor pasa a los handlers. */
export interface CommandContext {
  /**
   * true solo cuando la salida va directo a la terminal interactiva
   * (último segmento del pipeline, sin redirect). Habilita el
   * coloreado `--color=auto` de ls/grep/diff.
   */
  color: boolean;
}

export interface CommandHandler {
  name: string;
  aliases?: string[];
  execute: (args: string[], flags: string[], stdin?: string, ctx?: CommandContext) => CommandOutput;
}
