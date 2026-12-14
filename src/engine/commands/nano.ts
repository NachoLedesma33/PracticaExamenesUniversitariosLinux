import type { CommandHandler } from '../../types';

// La apertura interactiva la maneja la UI (TextEditor) vía detectEditorCommand.
export const nano: CommandHandler = {
  name: 'nano',
  execute: (args) => {
    const file = args.find((a) => !a.startsWith('+')) || '';
    return {
      stdout: `nano: editor interactivo — abrelo desde la terminal principal${file ? ` (archivo: ${file})` : ''}\n`,
      stderr: '',
      exitCode: 0,
    };
  },
};
