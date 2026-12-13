import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';

function expandSet(spec: string): string[] {
  const out: string[] = [];
  let escaped = false;
  const chars: string[] = [];
  for (let i = 0; i < spec.length; i++) {
    const c = spec[i];
    if (escaped) {
      chars.push(c === 'n' ? '\n' : c === 't' ? '\t' : c === '\\' ? '\\' : c);
      escaped = false;
    } else if (c === '\\') escaped = true;
    else chars.push(c);
  }
  for (let i = 0; i < chars.length; i++) {
    if (chars[i] === '-' && i > 0 && i < chars.length - 1) {
      const start = out[out.length - 1];
      const end = chars[i + 1];
      const from = start.charCodeAt(0);
      const to = end.charCodeAt(0);
      if (to >= from) {
        for (let code = from + 1; code <= to; code++) out.push(String.fromCharCode(code));
      }
      i++; // saltea el extremo (ya agregado)
    } else {
      out.push(chars[i]);
    }
  }
  return out;
}

export const tr: CommandHandler = {
  name: 'tr',
  execute: (args, flags, stdin) => {
    const store = useTerminalStore.getState() as any;
    const squeeze = flags.includes('-s') || flags.includes('--squeeze-repeats');
    const del = flags.includes('-d') || flags.includes('--delete');
    const complement = flags.includes('-c') || flags.includes('-C') || flags.includes('--complement');

    let text: string;
    if (args.length > 0 && stdin === undefined) {
      // tr no toma archivos: si el único arg es un archivo existente sin sets, error
      text = '';
    } else {
      text = stdin ?? '';
    }
    if (args.length === 0) {
      return { stdout: '', stderr: 'tr: uso: tr [-s] [-d] SET1 [SET2]', exitCode: 1 };
    }
    if (stdin === undefined && text === '') {
      // sin stdin no hay entrada: salida vacía (útil en pipes con handler anterior vacío)
      text = '';
    }

    const set1 = expandSet(args[0]);
    const set2 = args[1] !== undefined ? expandSet(args[1]) : [];

    let result = text;
    if (del) {
      const delSet = new Set(set1);
      result = result.split('').filter((ch) => !delSet.has(ch)).join('');
    } else if (set2.length > 0) {
      const map = new Map<string, string>();
      set1.forEach((ch, i) => {
        map.set(ch, set2[Math.min(i, set2.length - 1)]);
      });
      result = result.split('').map((ch) => (complement ? (map.has(ch) ? ch : set2[set2.length - 1]) : map.get(ch) ?? ch)).join('');
      // complement con traducción: chars fuera de set1 -> último de set2 (simplificado)
      if (complement) {
        result = text.split('').map((ch) => (set1.includes(ch) ? ch : set2[set2.length - 1])).join('');
      }
    }

    if (squeeze) {
      const squeezeSet = new Set(del && args[1] !== undefined ? expandSet(args[1]) : set1);
      let out = '';
      let prev = '';
      for (const ch of result) {
        if (ch === prev && squeezeSet.has(ch)) continue;
        out += ch;
        prev = ch;
      }
      result = out;
    }

    void store; void resolvePath;
    if (result === '') return { stdout: '', stderr: '', exitCode: 0 };
    return { stdout: result.endsWith('\n') || result === '' ? result : result, stderr: '', exitCode: 0 };
  },
};
