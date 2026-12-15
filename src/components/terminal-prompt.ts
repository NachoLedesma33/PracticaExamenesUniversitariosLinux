export interface PendingConfirmLike {
  prompts: string[];
}

/**
 * Etiqueta a mostrar en lugar del prompt de shell (`user@host:cwd$`), o null
 * si corresponde el prompt normal. Prioridad: confirmación -i > captura de
 * script interactivo (interactivePrompt) > modo captura de archivo.
 *
 * Vive en su propio módulo (no en TerminalInput.tsx) porque la regla
 * react-refresh/only-export-components de ESLint prohíbe mezclar componentes
 * con helpers exportados en el mismo archivo.
 */
export interface PromptContext {
  user: string;
  hostname: string;
  cwd: string;
  home: string;
  vars?: Record<string, string>;
}

/**
 * Fase 4 — Prompt real: decodifica PS1 como bash (`\u \h \H \w \W \$ \t \d \@`)
 * y expande $VAR/${VAR} con las variables de la sesión. `\w` abrevia $HOME
 * como `~`, igual que en una terminal real.
 */
export function decodePrompt(ps1: string, ctx: PromptContext): string {
  const vars: Record<string, string> = {
    USER: ctx.user, HOSTNAME: ctx.hostname, HOME: ctx.home, PWD: ctx.cwd,
    ...(ctx.vars ?? {}),
  };
  const expanded = ps1.replace(
    /\$\{([A-Za-z_][A-Za-z0-9_]*)\}|\$([A-Za-z_][A-Za-z0-9_]*)/g,
    (_m, braced: string | undefined, plain: string | undefined) => vars[braced ?? plain ?? ''] ?? '',
  );

  const home = ctx.home;
  const cwdShort = ctx.cwd === home
    ? '~'
    : home.length > 1 && ctx.cwd.startsWith(home + '/')
      ? '~' + ctx.cwd.slice(home.length)
      : ctx.cwd;
  const cwdBase = ctx.cwd === home ? '~' : ctx.cwd === '/' ? '/' : (ctx.cwd.split('/').pop() ?? ctx.cwd);

  const now = new Date();
  const p2 = (n: number) => String(n).padStart(2, '0');
  const time24 = `${p2(now.getHours())}:${p2(now.getMinutes())}:${p2(now.getSeconds())}`;
  const hour12 = ((now.getHours() + 11) % 12) + 1;
  const time12 = `${hour12}:${p2(now.getMinutes())} ${now.getHours() < 12 ? 'AM' : 'PM'}`;
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dateShort = `${days[now.getDay()]} ${months[now.getMonth()]} ${String(now.getDate()).padStart(2, ' ')}`;

  let out = '';
  for (let i = 0; i < expanded.length; i++) {
    const c = expanded[i];
    if (c !== '\\') { out += c; continue; }
    const n = expanded[++i];
    if (n === undefined) { out += '\\'; break; }
    switch (n) {
      case 'u': out += ctx.user; break;
      case 'h': case 'H': out += ctx.hostname; break;
      case 'w': out += cwdShort; break;
      case 'W': out += cwdBase; break;
      case '$': out += ctx.user === 'root' ? '#' : '$'; break;
      case '\\': out += '\\'; break;
      case 'n': out += '\n'; break;
      case 't': out += time24; break;
      case 'd': out += dateShort; break;
      case '@': out += time12; break;
      case '[': case ']': break;
      default: out += n;
    }
  }
  return out;
}

export function inputPromptLabel(opts: {
  pendingConfirm: PendingConfirmLike | null;
  interactivePrompt: string | null;
  captureMode: boolean;
}): string | null {
  if (opts.pendingConfirm) return opts.pendingConfirm.prompts.join(' ');
  if (opts.interactivePrompt !== null) return opts.interactivePrompt || 'stdin>';
  if (opts.captureMode) return 'captura>';
  return null;
}
