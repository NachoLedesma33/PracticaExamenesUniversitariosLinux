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

export interface CommandHandler {
  name: string;
  aliases?: string[];
  execute: (args: string[], flags: string[], stdin?: string) => CommandOutput;
}
