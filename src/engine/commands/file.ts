import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';
import { canRead } from '../access';
import { pathErrorKind, PATH_ERROR_MESSAGES } from '../path-error';

/** Detecta el tipo por magic numbers (formatos del simulador + heurística de texto). */
function detectContent(content: string, resolvedPath: string): string {
  // Marcador de los binarios del template (/bin, /usr/bin...).
  if (content.startsWith('[binario simulado]')) return 'ELF 64-bit LSB pie executable, x86-64';
  if (content === '') {
    // Los binarios del template (/bin, /sbin) no tienen contenido cargado:
    // representan ejecutables ELF del sistema.
    return /(^|\/)(bin|sbin)\//.test(resolvedPath)
      ? 'ELF 64-bit LSB pie executable, x86-64'
      : 'vacío';
  }
  if (content.startsWith('\x7fELF')) return 'ELF 64-bit LSB pie executable, x86-64';
  if (content.startsWith('TAR1:')) return 'archivo tar';
  if (content.startsWith('GZ1:')) return 'datos comprimidos gzip';
  if (content.startsWith('Z1:')) return 'datos comprimidos LZW';
  if (content.startsWith('[zip archive') || content.startsWith('PK\x03\x04')) return 'datos de archivo Zip';
  if (content.startsWith('#!')) {
    const interp = content.split('\n')[0]!.slice(2).trim().split(/\s+/)[0] ?? '';
    const base = interp.split('/').pop() ?? interp;
    if (base === 'bash') return 'script de interpretador Bourne-Again (bash), texto ASCII';
    if (base === 'sh') return 'script de shell, texto ASCII';
    if (base === 'python3' || base === 'python') return `script de Python, texto ASCII`;
    return `script ${base ? `${base}, ` : ''}texto ASCII`;
  }
  let ascii = true;
  for (const ch of content) {
    const code = ch.codePointAt(0) ?? 0;
    if (code > 127) { ascii = false; break; }
    if (code < 32 && ch !== '\n' && ch !== '\t' && ch !== '\r') return 'datos binarios';
  }
  return ascii ? 'texto ASCII' : 'texto Unicode UTF-8';
}

export const fileCmd: CommandHandler = {
  name: 'file',
  execute: (args, flags, stdin) => {
    const store = useTerminalStore.getState();
    const follow = flags.includes('-L') || flags.includes('--dereference');

    if (args.length === 0) {
      if (stdin === undefined) {
        return { stdout: '', stderr: "file: faltan operandos", exitCode: 1 };
      }
      return { stdout: `standard input: ${detectContent(stdin, '')}\n`, stderr: '', exitCode: 0 };
    }

    const out: string[] = [];
    const errs: string[] = [];

    for (const arg of args) {
      const resolved = resolvePath(store.cwd, arg);
      const node = follow ? (store.getNodeResolved(resolved) ?? null) : store.getNode(resolved);
      if (!node) {
        const kind = pathErrorKind(store, resolved, arg) ?? 'ENOENT';
        errs.push(`file: cannot open '${arg}' (${PATH_ERROR_MESSAGES[kind]})`);
        continue;
      }
      let tipo: string;
      switch (node.type) {
        case 'd': tipo = 'directorio'; break;
        case 'l': tipo = `enlace simbólico a ${node.linkTarget ?? ''}`; break;
        case 'b': tipo = 'archivo especial de bloque'; break;
        case 'c': tipo = 'archivo especial de carácter'; break;
        case 'p': tipo = 'tubería FIFO'; break;
        case 's': tipo = 'socket'; break;
        default:
          if (!canRead(node.permissions)) {
            errs.push(`file: cannot open '${arg}' (Permission denied)`);
            continue;
          }
          tipo = detectContent(node.content ?? '', resolved);
      }
      out.push(`${arg}: ${tipo}`);
    }

    return {
      stdout: out.join('\n') + (out.length ? '\n' : ''),
      stderr: errs.join('\n'),
      exitCode: errs.length > 0 ? 1 : 0,
    };
  },
};
