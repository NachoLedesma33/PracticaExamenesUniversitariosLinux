import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';
import { canRead } from '../access';
import { ansiWrap, resolveColor } from '../../utils/ansi';

export const diff: CommandHandler = {
  name: 'diff',
  execute: (args, flags, stdin, ctx) => {
    void stdin;
    // GNU diff no colorea por default: solo con --color[=auto|always].
    const useColor = resolveColor(flags, ctx, false);
    if (args.length < 2) {
      return { stdout: '', stderr: 'diff: faltan operandos', exitCode: 1 };
    }
    const store = useTerminalStore.getState();
    const f1 = resolvePath(store.cwd, args[0]);
    const f2 = resolvePath(store.cwd, args[1]);
    const n1 = store.getNode(f1); const n2 = store.getNode(f2);
    if (!n1) return { stdout: '', stderr: `diff: ${args[0]}: No existe`, exitCode: 1 };
    if (!n2) return { stdout: '', stderr: `diff: ${args[1]}: No existe`, exitCode: 1 };
    if (n1.type === 'd') return { stdout: '', stderr: `diff: ${args[0]}: Es un directorio`, exitCode: 2 };
    if (n2.type === 'd') return { stdout: '', stderr: `diff: ${args[1]}: Es un directorio`, exitCode: 2 };
    if (!canRead(n1.permissions)) return { stdout: '', stderr: `diff: ${args[0]}: Permission denied`, exitCode: 2 };
    if (!canRead(n2.permissions)) return { stdout: '', stderr: `diff: ${args[1]}: Permission denied`, exitCode: 2 };
    const c1 = n1.content ?? ''; const c2 = n2.content ?? '';
    if (c1 === c2) return { stdout: '', stderr: '', exitCode: 0 };

    const linesOf = (content: string) => {
      const lines = content.split('\n');
      if (lines[lines.length - 1] === '') lines.pop();
      return lines;
    };
    const l1 = linesOf(c1);
    const l2 = linesOf(c2);
    const out: string[] = [];

    const removed = (l: string) => (useColor ? ansiWrap(l, '31') : l);
    const added = (l: string) => (useColor ? ansiWrap(l, '32') : l);
    for (let i = 0; i < Math.max(l1.length, l2.length); i++) {
      const oldLine = l1[i];
      const newLine = l2[i];
      if (oldLine === newLine) continue;
      if (oldLine === undefined) {
        out.push(`${i}a${i + 1}`);
        out.push(added(`> ${newLine}`));
      } else if (newLine === undefined) {
        out.push(`${i + 1}d${i}`);
        out.push(removed(`< ${oldLine}`));
      } else {
        out.push(`${i + 1}c${i + 1}`);
        out.push(removed(`< ${oldLine}`));
        out.push(useColor ? ansiWrap('---', '90') : '---');
        out.push(added(`> ${newLine}`));
      }
    }
    return { stdout: out.join('\n') + '\n', stderr: '', exitCode: 1 };
  },
};
