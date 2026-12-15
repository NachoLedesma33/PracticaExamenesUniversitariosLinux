import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';

/**
 * Fase 4 — `alias` / `unalias` de la shell viva.
 * Los alias se guardan en sesión (shellAliases) y el executor los expande
 * en posición de comando (primer comando de cada etapa de pipeline).
 * `alias nombre='valor'` define; `alias nombre` muestra; sin args lista.
 */
function formatAlias(name: string, value: string): string {
  return `alias ${name}='${value.replace(/'/g, `'\\''`)}'`;
}

export const aliasCmd: CommandHandler = {
  name: 'alias',
  execute: (args) => {
    const store = useTerminalStore.getState();
    const aliases = { ...(store.shellAliases ?? {}) };
    const out: string[] = [];
    const errs: string[] = [];

    if (args.length === 0) {
      for (const name of Object.keys(aliases).sort()) out.push(formatAlias(name, aliases[name]));
      return { stdout: out.join('\n') + (out.length ? '\n' : ''), stderr: '', exitCode: 0 };
    }

    let changed = false;
    for (const arg of args) {
      const eq = arg.indexOf('=');
      if (eq > 0) {
        const name = arg.slice(0, eq);
        let value = arg.slice(eq + 1);
        if (value.length >= 2 && ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))) {
          value = value.slice(1, -1);
        }
        aliases[name] = value;
        changed = true;
      } else if (aliases[arg] !== undefined) {
        out.push(formatAlias(arg, aliases[arg]));
      } else {
        errs.push(`bash: alias: ${arg}: no encontrado`);
      }
    }
    if (changed) store.updateSession?.({ shellAliases: aliases });
    return {
      stdout: out.join('\n') + (out.length ? '\n' : ''),
      stderr: errs.join('\n'),
      exitCode: errs.length > 0 ? 1 : 0,
    };
  },
};

export const unaliasCmd: CommandHandler = {
  name: 'unalias',
  execute: (args, flags) => {
    const store = useTerminalStore.getState();
    if (flags.includes('-a')) {
      store.updateSession?.({ shellAliases: {} });
      return { stdout: '', stderr: '', exitCode: 0 };
    }
    const aliases = { ...(store.shellAliases ?? {}) };
    const errs: string[] = [];
    let changed = false;
    for (const name of args) {
      if (aliases[name] !== undefined) {
        delete aliases[name];
        changed = true;
      } else {
        errs.push(`bash: unalias: ${name}: no encontrado`);
      }
    }
    if (changed) store.updateSession?.({ shellAliases: aliases });
    if (args.length === 0 && errs.length === 0) {
      return { stdout: '', stderr: 'bash: unalias: falta el nombre del alias', exitCode: 1 };
    }
    return { stdout: '', stderr: errs.join('\n'), exitCode: errs.length > 0 ? 1 : 0 };
  },
};
