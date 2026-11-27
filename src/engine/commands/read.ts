import type { CommandHandler } from '../../types';

export const read: CommandHandler = {
  name: 'read',
  execute: (args, flags = []) => {
    const unknownFlag = flags.find(flag => flag !== '-p');
    if (unknownFlag) {
      return { stdout: '', stderr: `read: opción desconocida '${unknownFlag}'`, exitCode: 1 };
    }

    const hasPrompt = flags.includes('-p');
    const variableIndex = hasPrompt ? 1 : 0;
    const variable = args[variableIndex];
    if (!variable) {
      return { stdout: '', stderr: 'read: se esperaba nombre de variable', exitCode: 1 };
    }

    return { stdout: hasPrompt ? args[0] ?? '' : '', stderr: '', exitCode: 0 };
  },
};
