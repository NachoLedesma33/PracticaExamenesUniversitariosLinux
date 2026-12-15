import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath, dirname } from '../../utils';

/**
 * Canonicaliza un operando componente a componente (como el kernel):
 * `.`/`..` y symlinks en cualquier posición; los relativos se resuelven
 * contra el directorio del enlace. Devuelve null si hay loop de enlaces.
 */
function canonicalize(cwd: string, t: string, getNode: (p: string) => { type: string; linkTarget?: string } | null): string | null {
  let parts: string[];
  if (t.startsWith('/')) parts = t.split('/');
  else if (t.startsWith('~')) parts = ['home', 'usuario', ...t.slice(1).split('/')];
  else parts = [...cwd.split('/'), ...t.split('/')];

  let cur = '/';
  let queue = parts.filter((p) => p !== '');
  let hops = 0;

  while (queue.length > 0) {
    const part = queue.shift()!;
    if (part === '.') continue;
    if (part === '..') { cur = dirname(cur); continue; }
    const candidate = cur === '/' ? `/${part}` : `${cur}/${part}`;
    const node = getNode(candidate);
    if (node?.type === 'l' && node.linkTarget) {
      if (++hops > 40) return null;
      const resolvedLink = resolvePath(dirname(candidate), node.linkTarget);
      // Reiniciar con el destino del enlace + el resto sin resolver.
      const rest = [...resolvedLink.split('/').filter(Boolean), ...queue];
      cur = '/';
      queue = rest;
      continue;
    }
    cur = candidate;
  }
  return cur;
}

/**
 * `realpath <ruta>...`: ruta absoluta canónica por operando.
 * Sin `-m` exige que el destino exista; los operandos válidos se imprimen
 * igual y el exit code es 1 si alguno falló.
 */
export const realpath: CommandHandler = {
  name: 'realpath',
  execute: (args, flags = []) => {
    const targets = args.filter((a) => !a.startsWith('-'));
    if (targets.length === 0) {
      return { stdout: '', stderr: 'realpath: falta el operando', exitCode: 1 };
    }
    const store = useTerminalStore.getState();
    const noStrict = flags.includes('-m') || flags.includes('--no-options');

    const out: string[] = [];
    const errors: string[] = [];

    for (const t of targets) {
      const cur = canonicalize(store.cwd, t, (p) => store.getNode(p));
      if (cur === null) {
        errors.push(`realpath: ${t}: Demasiados niveles de enlaces simbólicos`);
        continue;
      }
      if (!store.getNode(cur) && !noStrict) {
        errors.push(`realpath: ${t}: No existe el archivo o el directorio`);
        continue;
      }
      out.push(cur);
    }

    return {
      stdout: out.length ? out.join('\n') + '\n' : '',
      stderr: errors.join('\n'),
      exitCode: errors.length > 0 ? 1 : 0,
    };
  },
};
