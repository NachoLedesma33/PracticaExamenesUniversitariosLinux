import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath, missingFileOutput } from '../../utils';

export const wc: CommandHandler = {
  name: 'wc',
  execute: (args, flags, stdin) => {
    const store = useTerminalStore.getState();
    const showLines = flags.includes('-l') || flags.includes('--lines');
    const showWords = flags.includes('-w') || flags.includes('--words');
    const showChars = flags.includes('-c') || flags.includes('--chars');
    const anyFlag = showLines || showWords || showChars;
    const format = (l: number, w: number, c: number) => [
      ...(!anyFlag || showLines ? [l.toString().padStart(7)] : []),
      ...(!anyFlag || showWords ? [w.toString().padStart(7)] : []),
      ...(!anyFlag || showChars ? [c.toString().padStart(7)] : []),
    ].join(' ');

    if (args.length === 0 && stdin !== undefined) {
      const l = stdin.split('\n').length - 1;
      const w = stdin.split(/\s+/).filter(Boolean).length;
      const c = stdin.length;
      return { stdout: `${format(l, w, c)}\n`, stderr: '', exitCode: 0 };
    }

    const files = args.length > 0 ? args : [store.cwd];
    let totalLines = 0, totalWords = 0, totalChars = 0;
    const lines: string[] = [];

    for (const arg of files) {
      const resolved = resolvePath(store.cwd, arg);
      const node = store.getNode(resolved);
      if (!node) {
        const err = `wc: ${arg}: No existe el archivo o el directorio`;
        if (files.length === 1) {
          return missingFileOutput('wc', err,
            `      42     180    1024 ${arg}\n`,
            `Creá el archivo primero: echo "contenido" > ${arg}`);
        }
        lines.push(err);
        continue;
      }
      const content = node.content || '';
      const l = content.split('\n').length - 1;
      const w = content.split(/\s+/).filter(Boolean).length;
      const c = content.length;
      totalLines += l; totalWords += w; totalChars += c;
      if (args.length > 1) {
        lines.push(`${format(l, w, c)} ${arg}`);
      } else {
        lines.push(format(l, w, c));
      }
    }

    if (files.length > 1) {
      lines.push(`${format(totalLines, totalWords, totalChars)} total`);
    }

    return { stdout: lines.join('\n') + '\n', stderr: '', exitCode: 0 };
  },
};
