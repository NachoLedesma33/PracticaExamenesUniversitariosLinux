import type { CommandHandler } from '../../types';

// La apertura interactiva la maneja la UI (TextEditor) vía detectEditorCommand.
export const gedit: CommandHandler = {
  name: 'gedit',
  execute: (args) => {
    const file = args.find((a) => !a.startsWith('+')) || '';
    return {
      stdout: `gedit: editor interactivo — abrelo desde la terminal principal${file ? ` (archivo: ${file})` : ''}\n`,
      stderr: '',
      exitCode: 0,
    };
  },
};
