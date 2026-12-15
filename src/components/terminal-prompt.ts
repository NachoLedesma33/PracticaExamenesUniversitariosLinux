export interface PendingConfirmLike {
  prompts: string[];
}

/**
 * Etiqueta a mostrar en lugar del prompt de shell (`user@host:cwd$`), o null
 * si corresponde el prompt normal. Prioridad: confirmación -i > captura de
 * script interactivo (interactivePrompt) > modo captura de archivo.
 *
 * Vive en su propio módulo (no en TerminalInput.tsx) porque la regla
 * react-refresh/only-export-components de ESLint prohíbe mezclar componentes
 * con helpers exportados en el mismo archivo.
 */
export function inputPromptLabel(opts: {
  pendingConfirm: PendingConfirmLike | null;
  interactivePrompt: string | null;
  captureMode: boolean;
}): string | null {
  if (opts.pendingConfirm) return opts.pendingConfirm.prompts.join(' ');
  if (opts.interactivePrompt !== null) return opts.interactivePrompt || 'stdin>';
  if (opts.captureMode) return 'captura>';
  return null;
}
