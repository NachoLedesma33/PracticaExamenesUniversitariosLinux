import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';
import { canRead } from '../access';

export const uniq: CommandHandler = {
  name: 'uniq',
  execute: (args, flags, stdin) => {
    const store = useTerminalStore.getState();
    const countFlag = flags.includes('-c') || flags.includes('--count');
    const dupFlag = flags.includes('-d') || flags.includes('--repeated');
    const uniqFlag = flags.includes('-u') || flags.includes('--unique');

    let text: string;
    if (args.length === 0) {
      if (stdin === undefined) return { stdout: '', stderr: '', exitCode: 0 };
      text = stdin;
    } else {
      const resolved = resolvePath(store.cwd, args[0]);
      const node = store.getNode(resolved);
      if (!node) {
        return { stdout: '', stderr: `uniq: ${args[0]}: No existe el archivo`, exitCode: 1 };
      }
      if (node.type === 'd') return { stdout: '', stderr: `uniq: ${args[0]}: Es un directorio`, exitCode: 1 };
      if (!canRead(node.permissions)) return { stdout: '', stderr: `uniq: ${args[0]}: Permission denied`, exitCode: 1 };
      text = node.content ?? '';
    }

    const lines = text.split('\n');
    if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();

    const groups: { line: string; count: number }[] = [];
    for (const line of lines) {
      const last = groups[groups.length - 1];
      if (last && last.line === line) last.count++;
      else groups.push({ line, count: 1 });
    }

    const out: string[] = [];
    for (const g of groups) {
      if (dupFlag && g.count < 2) continue;
      if (uniqFlag && g.count !== 1) continue;
      out.push(countFlag ? `${String(g.count).padStart(7)} ${g.line}` : g.line);
    }

    return { stdout: out.join('\n') + (out.length ? '\n' : ''), stderr: '', exitCode: 0 };
  },
};
