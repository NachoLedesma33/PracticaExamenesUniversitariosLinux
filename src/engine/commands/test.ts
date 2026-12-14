import type { CommandHandler } from '../../types';
import { evaluateTestTokens } from '../test-expr';
import { defaultVars } from '../expansion';

export const testCmd: CommandHandler = {
  name: 'test',
  execute: (args) => ({
    stdout: '',
    stderr: '',
    exitCode: evaluateTestTokens(args, { vars: defaultVars() }) ? 0 : 1,
  }),
};

export const bracketCmd: CommandHandler = {
  name: '[',
  execute: (args) => {
    if (args.length === 0 || args[args.length - 1] !== ']') {
      return { stdout: '', stderr: '[: falta el corchete de cierre ]', exitCode: 2 };
    }
    return {
      stdout: '',
      stderr: '',
      exitCode: evaluateTestTokens(args.slice(0, -1), { vars: defaultVars() }) ? 0 : 1,
    };
  },
};
