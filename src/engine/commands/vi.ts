import type { CommandHandler } from '../../types';

// La apertura interactiva la maneja la UI (TextEditor) vía detectEditorCommand.
// Este handler es el fallback cuando el comando llega por el motor (tests/scripts).
function editorFallback(name: string): CommandHandler {
  return {
    name,
    execute: (args) => {
      const file = args.find((a) => !a.startsWith('+')) || '';
      return {
        stdout: `${name}: editor interactivo — abrelo desde la terminal principal${file ? ` (archivo: ${file})` : ''}\n`,
        stderr: '',
        exitCode: 0,
      };
    },
  };
}

export const vi = editorFallback('vi');
export const vim = editorFallback('vim');
