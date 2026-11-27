import type { CommandHandler, VFSNode } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath, parseMode, missingFileNoOutput } from '../../utils';

const GROUP_START: Record<string, number> = { u: 0, g: 3, o: 6 };
const PERM_OFFSET: Record<string, number> = { r: 0, w: 1, x: 2, X: 2, s: 2, t: 2 };

/**
 * Aplica una cláusula simbólica (ug+rx, u=rw, o-x, g+s) sobre los 9 bits de modo.
 * `=` fija el grupo indicado (los bits no mencionados quedan en '-'); '+'/'-'
 * suman o quitan permisos conservando el resto.
 */
function applyClause(current: string, clause: string): string {
  const match = clause.match(/^([ugoa]*)([+\-=])([rwxstX]*)$/);
  if (!match) return current;

  const [, whoRaw, op, what] = match;
  const who = whoRaw || 'a';
  const groups = new Set<string>(
    (who === 'a' ? ['u', 'g', 'o'] : who.split('')).filter((w) => w in GROUP_START)
  );

  const newMode = current.split('');
  const explicit = new Set<number>();

  for (const ch of what) {
    for (const g of groups) {
      const idx = GROUP_START[g] + (PERM_OFFSET[ch] ?? 0);
      explicit.add(idx);
      if (op === '+') {
        if (ch === 's') newMode[idx] = newMode[idx] === 'x' ? 's' : 'S';
        else if (ch === 't') newMode[idx] = newMode[idx] === 'x' ? 't' : 'T';
        else newMode[idx] = ch === 'X' ? 'x' : ch;
      } else if (op === '-') {
        if (newMode[idx] === ch || newMode[idx] === ch.toUpperCase()) newMode[idx] = '-';
      } else {
        if (ch === 's') newMode[idx] = what.includes('x') ? 's' : 'S';
        else if (ch === 't') newMode[idx] = what.includes('x') ? 't' : 'T';
        else newMode[idx] = ch === 'X' ? 'x' : ch;
      }
    }
  }

  if (op === '=') {
    for (const g of groups) {
      for (let offset = 0; offset < 3; offset++) {
        const idx = GROUP_START[g] + offset;
        if (!explicit.has(idx)) newMode[idx] = '-';
      }
    }
  }

  return newMode.join('');
}

function isValidMode(mode: string): boolean {
  if (/^[0-7]{3,4}$/.test(mode)) return true;
  return mode.split(',').every(clause => {
    const match = clause.trim().match(/^([ugoa]*)([+\-=])([rwxstX]*)$/);
    return !!match && (match[2] === '=' || match[3].length > 0);
  });
}

export const chmod: CommandHandler = {
  name: 'chmod',
  execute: (args, flags) => {
    if (args.length < 2) {
      return { stdout: '', stderr: 'chmod: faltan operandos', exitCode: 1 };
    }

    const store = useTerminalStore.getState();
    const recursive = flags.includes('-R') || flags.includes('--recursive')
      || args.includes('-R') || args.includes('--recursive');
    const operands = args.filter(a => a !== '-R' && a !== '--recursive');
    const mode = operands[0];
    const files = operands.slice(1);
    if (!mode || files.length === 0) {
      return { stdout: '', stderr: 'chmod: faltan operandos', exitCode: 1 };
    }
    if (!isValidMode(mode)) {
      return { stdout: '', stderr: `chmod: modo inválido '${mode}'`, exitCode: 1 };
    }

    const targets: { path: string; node: VFSNode }[] = [];
    const collect = (path: string, display: string): string | null => {
      const node = store.getNode(path);
      if (!node) {
        return `chmod: no se puede acceder a '${display}': No existe el archivo`;
      }
      if (node.permissions.owner === 'root' && store.user !== 'root') {
        return `chmod: cambiando permisos de '${display}': Operación no permitida`;
      }
      targets.push({ path, node });
      if (recursive && node.type === 'd') {
        for (const entry of store.listDir(path) ?? []) {
          const err = collect(`${path}/${entry}`, `${display}/${entry}`);
          if (err) return err;
        }
      }
      return null;
    };

    for (const file of files) {
      const err = collect(resolvePath(store.cwd, file), file);
      if (err) {
        return missingFileNoOutput('chmod', err,
          err.includes('No existe') ? `Creá el archivo primero: touch ${file}` : 'Solo el dueño o root puede cambiar permisos');
      }
    }

    for (const { path, node } of targets) {
      let current = node.permissions.mode;
      if (/^[0-7]{3,4}$/.test(mode)) {
        const oct = mode.length === 4 ? mode : '0' + mode;
        current = parseMode(oct.slice(1));
      } else {
        for (const clause of mode.split(',')) {
          current = applyClause(current, clause.trim());
        }
      }
      store.setNode(path, { ...node, permissions: { ...node.permissions, mode: current } });
    }

    return { stdout: '', stderr: '', exitCode: 0 };
  },
};
