import type { CommandHandler } from '../../types';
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

export const chmod: CommandHandler = {
  name: 'chmod',
  execute: (args) => {
    if (args.length < 2) {
      return { stdout: '', stderr: 'chmod: faltan operandos', exitCode: 1 };
    }

    const store = useTerminalStore.getState();
    const mode = args[0];
    const files = args.slice(1);

    for (const file of files) {
      const resolved = resolvePath(store.cwd, file);
      const node = store.getNode(resolved);
      if (!node) {
        return missingFileNoOutput('chmod',
          `chmod: no se puede acceder a '${file}': No existe el archivo`,
          `Creá el archivo primero: touch ${file}`);
      }

      const newNode = { ...node, permissions: { ...node.permissions } };
      let current = newNode.permissions.mode;

      if (/^\d{3,4}$/.test(mode)) {
        const oct = mode.length === 4 ? mode : '0' + mode;
        current = parseMode(oct.slice(1));
      } else if (/[+\-=]/.test(mode)) {
        for (const clause of mode.split(',')) {
          current = applyClause(current, clause.trim());
        }
      }

      newNode.permissions.mode = current;
      store.setNode(resolved, newNode);
    }

    return { stdout: '', stderr: '', exitCode: 0 };
  },
};
