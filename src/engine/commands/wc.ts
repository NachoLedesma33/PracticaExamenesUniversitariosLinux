import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath, missingFileOutput } from '../../utils';
import { canRead } from '../access';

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

    const files = args.filter(a => !a.startsWith('-'));

    if (files.length === 0 && stdin !== undefined) {
      const l = stdin.split('\n').length - 1;
      const w = stdin.split(/\s+/).filter(Boolean).length;
      const c = stdin.length;
      return { stdout: `${format(l, w, c)}\n`, stderr: '', exitCode: 0 };
    }

    if (files.length === 0) {
      return { stdout: `${format(0, 0, 0)}\n`, stderr: '', exitCode: 0 };
    }

    let totalLines = 0, totalWords = 0, totalChars = 0;
    const out: string[] = [];
    const err: string[] = [];

    for (const arg of files) {
      const resolved = resolvePath(store.cwd, arg);
      const node = store.getNode(resolved);
      if (!node) {
        const msg = `wc: ${arg}: No existe el archivo o el directorio`;
        if (files.length === 1) {
          return missingFileOutput('wc', msg,
            `      42     180    1024 ${arg}\n`,
            `Creá el archivo primero: echo "contenido" > ${arg}`);
        }
        err.push(msg);
        continue;
      }
      if (node.type === 'd') {
        err.push(`wc: ${arg}: Es un directorio`);
        out.push(`${format(0, 0, 0)} ${arg}`);
        continue;
      }
      if (!canRead(node.permissions)) {
        err.push(`wc: ${arg}: Permission denied`);
        continue;
      }
      const content = node.content || '';
      const l = content.split('\n').length - 1;
      const w = content.split(/\s+/).filter(Boolean).length;
      const c = content.length;
      totalLines += l; totalWords += w; totalChars += c;
      if (args.length > 1) {
        out.push(`${format(l, w, c)} ${arg}`);
      } else {
        out.push(format(l, w, c));
      }
    }

    if (files.length > 1) {
      out.push(`${format(totalLines, totalWords, totalChars)} total`);
    }

    return {
      stdout: out.length > 0 ? out.join('\n') + '\n' : '',
      stderr: err.join('\n'),
      exitCode: err.length > 0 ? 1 : 0,
    };
  },
};
