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
    // Ancho común a todas las filas: mínimo 7 (clásico), pero crece si algún
    // conteo (o el total) tiene más dígitos, para que los nombres alineen.
    const format = (l: number, w: number, c: number, width = 7) => [
      ...(!anyFlag || showLines ? [l.toString().padStart(width)] : []),
      ...(!anyFlag || showWords ? [w.toString().padStart(width)] : []),
      ...(!anyFlag || showChars ? [c.toString().padStart(width)] : []),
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
    const rows: { l: number; w: number; c: number; label: string | null }[] = [];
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
        rows.push({ l: 0, w: 0, c: 0, label: arg });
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
      rows.push({ l, w, c, label: args.length > 1 ? arg : null });
    }

    const shown = (r: { l: number; w: number; c: number }): number[] => [
      ...(!anyFlag || showLines ? [r.l] : []),
      ...(!anyFlag || showWords ? [r.w] : []),
      ...(!anyFlag || showChars ? [r.c] : []),
    ];
    const width = Math.max(
      7,
      ...rows.flatMap((r) => shown(r).map((n) => String(n).length)),
      ...(files.length > 1 ? shown({ l: totalLines, w: totalWords, c: totalChars }).map((n) => String(n).length) : []),
    );
    const out = rows.map((r) => {
      const counts = format(r.l, r.w, r.c, width);
      return r.label ? `${counts} ${r.label}` : counts;
    });

    if (files.length > 1) {
      out.push(`${format(totalLines, totalWords, totalChars, width)} total`);
    }

    return {
      stdout: out.length > 0 ? out.join('\n') + '\n' : '',
      stderr: err.join('\n'),
      exitCode: err.length > 0 ? 1 : 0,
    };
  },
};
