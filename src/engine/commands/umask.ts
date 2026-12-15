import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';

function currentMask(store: ReturnType<typeof useTerminalStore.getState>): number {
  return parseInt(store.umask ?? '0022', 8) || 0;
}

function symbolic(mask: number): string {
  const perms = 0o777 & ~mask;
  // Como `umask -S` de bash: solo las letras presentes (sin guiones).
  const triple = (bits: number) =>
    `${bits & 4 ? 'r' : ''}${bits & 2 ? 'w' : ''}${bits & 1 ? 'x' : ''}`;
  return `u=${triple((perms >> 6) & 7)},g=${triple((perms >> 3) & 7)},o=${triple(perms & 7)}`;
}

/** Aplica una especificación simbólica (`u=rwx,g=rx,o=rx`) sobre los permisos base. */
function applySymbolic(mask: number, spec: string): number | null {
  let perms = 0o777 & ~mask;
  for (const clause of spec.split(',')) {
    const m = clause.match(/^([ugoa]*)([=+-])([rwx]*)$/);
    if (!m) return null;
    const who = m[1] === '' ? 'a' : m[1];
    const targets = who.includes('a') ? ['u', 'g', 'o'] : who.split('');
    let bits = 0;
    if (m[3].includes('r')) bits |= 4;
    if (m[3].includes('w')) bits |= 2;
    if (m[3].includes('x')) bits |= 1;
    for (const t of targets) {
      const shift = t === 'u' ? 6 : t === 'g' ? 3 : 0;
      const cur = (perms >> shift) & 7;
      const next = m[2] === '=' ? bits : m[2] === '+' ? cur | bits : cur & ~bits;
      perms = (perms & ~(7 << shift)) | ((next & 7) << shift);
    }
  }
  return 0o777 & ~perms;
}

/**
 * `umask [-S] [valor]`: sin valor imprime la máscara (octal o simbólica con -S);
 * acepta octal de 1 a 4 dígitos o especificación simbólica.
 */
export const umask: CommandHandler = {
  name: 'umask',
  execute: (args, flags = []) => {
    const store = useTerminalStore.getState();
    const showSymbolic = flags.includes('-S') || flags.includes('--symbolic');
    const value = args[0];

    if (value !== undefined) {
      let mask: number | null = null;
      if (/^[0-7]{1,4}$/.test(value)) {
        mask = parseInt(value, 8);
      } else if (/[ugoa=+-]/.test(value)) {
        mask = applySymbolic(currentMask(store), value);
      }
      if (mask === null) {
        return { stdout: '', stderr: `umask: valor inválido '${value}'`, exitCode: 1 };
      }
      const normalized = mask.toString(8).padStart(4, '0');
      store.updateSession?.({ umask: normalized });
      if (showSymbolic) return { stdout: `${symbolic(mask)}\n`, stderr: '', exitCode: 0 };
      return { stdout: '', stderr: '', exitCode: 0 };
    }

    if (showSymbolic) {
      return { stdout: `${symbolic(currentMask(store))}\n`, stderr: '', exitCode: 0 };
    }
    return { stdout: `${store.umask ?? '0022'}\n`, stderr: '', exitCode: 0 };
  },
};
