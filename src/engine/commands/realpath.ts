import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';

/** `realpath <ruta>`: muestra la ruta absoluta canónica (resuelve `.`/`..` y enlaces). */
export const realpath: CommandHandler = {
  name: 'realpath',
  execute: (args, flags = []) => {
    const targets = args.filter((a) => !a.startsWith('-'));
    if (targets.length === 0) {
      return { stdout: '', stderr: 'realpath: falta el operando', exitCode: 1 };
    }
    const store = useTerminalStore.getState() as any;
    const noStrict = flags.includes('-m');
    const out: string[] = [];
    for (const t of targets) {
      const resolved = resolvePath(store.cwd, t);
      let node = store.getNode(resolved);
      // Seguir enlaces simbólicos hasta el destino final
      let hops = 0;
      while (node?.type === 'l' && node.linkTarget && hops++ < 10) {
        const next = resolvePath(store.cwd, node.linkTarget);
        if (next === resolved) break;
        node = store.getNode(next);
        if (node) out.push(next);
      }
      const finalPath = out.length ? out[out.length - 1] : resolved;
      if (!store.getNode(finalPath) && !noStrict) {
        return { stdout: '', stderr: `realpath: ${t}: No existe el archivo o el directorio`, exitCode: 1 };
      }
      if (!out.length) out.push(finalPath);
    }
    return { stdout: out.join('\n') + '\n', stderr: '', exitCode: 0 };
  },
};
