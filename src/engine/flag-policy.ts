import type { CommandOutput } from '../types';

/**
 * F4 — Política de flags desconocidas (GNU fiel, decisión a):
 * cada comando declara sus flags válidas (curado de man.ts + handler).
 * El executor consulta este registro antes de invocar el handler:
 * flag no declarada -> stderr `cmd: opción desconocida '<flag>'`, sin stdout.
 *
 * Formas que el parser entrega en `flags[]`:
 * - combinadas cortas: `-la` llega como ['-l','-a']
 * - pegadas con dígito/`=`: se conservan enteras (`-n5`, `--opt=val`, `-9`)
 * - `-t:` (cut/sort) llega como ['-t','-:'] -> `extra` lo tolera.
 *
 * Comandos SIN spec quedan exentos a propósito (operandos que parecen
 * opciones): test/[ (expresión), find (word-options en args), echo/printf
 * (texto), dd/awk/env/export/set (asignaciones/programa), bash/sh/source/.
 * (runners de scripts), editores/paginadores, mail/wall/write/mesg (mensaje),
 * man/help (tema), cd/umask (operando). Su semántica ya se valida adentro.
 * Fase 5: sed (el script y `-i.sufijo` no se parten como flags normales:
 * el parser entrega `-i`, `-.`, `-b`... y el handler reconstruye el
 * sufijo) y xargs (wrapper: las flags posteriores al comando interno son
 * de ese comando, p. ej. `xargs ls -l`).
 * Bundle extra: yes exento (todo es el texto a repetir, como echo);
 * seq/nl/tac reconstruyen valores pegados partidos por el parser
 * (`-s,`, `-f%g`, `-ba`) dentro del handler, con spec declarada.
 */
export interface FlagSpec {
  /** Letras cortas válidas (sin el guión). */
  shorts?: string;
  /** Largas válidas (con `--`; `--opt=valor` se acepta si la base está). */
  longs?: string[];
  /** Flags enteras exactas adicionales (p. ej. '-:' de `-t:`). */
  extra?: string[];
  /** Patrones para flags enteras (señales `-9`, `-n+5`, compresión `-1`). */
  patterns?: RegExp[];
  /** Código de salida ante flag desconocida (default 1; grep usa 2). */
  exitCode?: number;
}

const GREP_SPEC: FlagSpec = {
  shorts: 'icvqnFElrRf',
  longs: ['--ignore-case', '--count', '--invert-match', '--quiet', '--line-number',
    '--fixed-strings', '--extended-regexp', '--recursive', '--file', '--color'],
  exitCode: 2,
};

const COMPRESS_SPEC: FlagSpec = {
  shorts: 'cdk',
  longs: ['--keep', '--stdout', '--decompress'],
};

export const FLAG_SPECS: Record<string, FlagSpec> = {
  // familia archivos / texto
  ls: { shorts: 'laARitSrdpF', longs: ['--all', '--directory', '--recursive', '--reverse', '--classify', '--color'] },
  stat: { shorts: 'cL', longs: ['--format', '--dereference'] },
  file: { shorts: 'bL', longs: ['--brief', '--dereference'] },
  tree: { shorts: 'adL', patterns: [/^-L\d+$/] },
  cat: { shorts: 'n', longs: ['--number'] },
  cp: { shorts: 'rRif', longs: ['--recursive', '--interactive', '--force'] },
  mv: { shorts: 'if', longs: ['--interactive', '--force'] },
  rm: { shorts: 'rfdiR', longs: ['--recursive', '--force', '--interactive', '--dir'] },
  mkdir: { shorts: 'p', longs: ['--parents'] },
  rmdir: {},
  touch: {},
  ln: { shorts: 'sf', longs: ['--symbolic', '--force'] },
  tee: { shorts: 'a', longs: ['--append'] },
  head: { shorts: 'n', longs: ['--lines'], patterns: [/^-\d+$/, /^-n[+-]?\d+$/] },
  tail: { shorts: 'n', longs: ['--lines'], patterns: [/^-\d+$/, /^-n[+-]?\d+$/] },
  wc: { shorts: 'lwc', longs: ['--lines', '--words', '--bytes', '--chars'] },
  sort: { shorts: 'rnfukto', longs: ['--reverse', '--numeric-sort', '--ignore-case'], extra: ['-:'], patterns: [/^-k\d/, /^-t./s, /^-o./s] },
  uniq: { shorts: 'cdu', longs: ['--count', '--repeated', '--unique'] },
  cut: { shorts: 'fdcb', longs: ['--fields', '--characters', '--bytes', '--delimiter'], extra: ['-:'], patterns: [/^-f./s, /^-d./s, /^-c./s, /^-b./s] },
  tr: { shorts: 'Ccds', longs: ['--complement', '--delete', '--squeeze-repeats'] },
  grep: GREP_SPEC,
  egrep: GREP_SPEC,
  fgrep: GREP_SPEC,
  diff: { longs: ['--color'] },
  cmp: { shorts: 'l', longs: ['--verbose'] },
  split: { shorts: 'lbCan', longs: ['--lines', '--bytes'] },

  // permisos
  chmod: { shorts: 'R', longs: ['--recursive'] },
  chown: { shorts: 'R', longs: ['--recursive'] },
  chgrp: { shorts: 'R', longs: ['--recursive'] },
  chattr: { shorts: 'Rria' },
  lsattr: { shorts: 'Rrd' },

  // procesos / sistema
  ps: { shorts: 'aefulxprt', longs: ['--no-headers'] },
  pstree: {},
  ss: { shorts: 'tulnpa' },
  top: { shorts: 'bnp', longs: ['--pid', '--iterations'] },
  kill: { shorts: 'l', patterns: [/^-\d+$/] },
  nice: { shorts: 'n', longs: ['--adjustment'], patterns: [/^-\d+$/, /^-\+\d+$/, /^-n[+-]?\d+$/] },
  renice: { patterns: [/^-\d+$/] },
  jobs: { shorts: 'l' },
  bg: {},
  fg: {},
  df: { shorts: 'hmki', longs: ['--human-readable'] },
  du: { shorts: 'hskmb', longs: ['--human-readable', '--summarize', '--bytes', '--max-depth'] },
  free: { shorts: 'mkgbhtws', longs: ['--bytes', '--giga', '--mega', '--total', '--wide'] },
  uptime: { shorts: 'p' },
  w: {},
  dmesg: {},
  systemctl: { longs: ['--no-pager'] },
  journalctl: { shorts: 'nup', longs: ['--lines', '--unit', '--priority', '--no-pager'], patterns: [/^-n\d+$/, /^-n[+-]\d+$/, /^-u.+/, /^-p.+/, /^-\d+$/] },
  mount: { shorts: 'aot' },
  umount: { shorts: 'ar', longs: ['--all', '--recursive'] },
  fdisk: { shorts: 'l', longs: ['--list'] },
  mke2fs: { shorts: 't' },
  mkswap: {},
  swapon: { shorts: 's', longs: ['--show', '--summary'] },
  swapoff: {},
  quota: { shorts: 'uv', longs: ['--verbose'] },
  vmstat: {},
  shutdown: { shorts: 'hrcP', longs: ['--halt', '--reboot', '--cancel'] },
  date: { shorts: 'd', longs: ['--date'] },
  cal: {},
  sleep: {},
  sync: {},
  pwd: {},
  whoami: {},
  clear: {},
  history: {},

  // usuarios / grupos
  useradd: { shorts: 'mGgdcdesu', longs: ['--create-home', '--gid', '--groups', '--home', '--home-dir', '--comment', '--shell', '--uid', '--expiredate', '--gecos'] },
  adduser: { shorts: 'mGgdcdesu', longs: ['--create-home', '--gid', '--groups', '--home', '--home-dir', '--comment', '--shell', '--uid', '--expiredate', '--gecos'] },
  usermod: { shorts: 'aGgdlmsu', longs: ['--append', '--append-groups', '--create-home', '--gid', '--groups', '--home', '--login'] },
  userdel: { shorts: 'r', longs: ['--remove'] },
  groupadd: { shorts: 'g', longs: ['--gid'] },
  groupdel: {},
  groupmod: { shorts: 'ng', longs: ['--name', '--gid'] },
  chsh: { shorts: 'ls', longs: ['--list-shells', '--shell'] },
  passwd: {},
  id: { shorts: 'ugGn', longs: ['--user', '--group', '--groups', '--name'] },
  groups: {},
  finger: {},
  login: {},
  newgrp: {},
  logout: {},
  who: { shorts: 'q', longs: ['--count'] },

  // correo / impresión / agenda (los de mensaje quedan exentos)
  lpr: { shorts: 'P' },
  lpq: { shorts: 'P' },
  lprm: { shorts: 'P' },
  lpc: { shorts: 'P' },
  lpstat: { shorts: 'adpt' },
  at: { shorts: 'dlqr' },
  atq: { shorts: 'V', longs: ['--version'] },
  atrm: {},
  batch: {},
  cron: { shorts: 'fl' },
  // crontab exento: su operando es la línea cron completa (`crontab 30 18 * * * ps -aef`
  // llega con las flags del comando cron como flags propias).
  realpath: { shorts: 'm' },
  which: {},

  // compresión / archivo
  tar: { shorts: 'ctxrAvfzjC' },
  gzip: { ...COMPRESS_SPEC, patterns: [/^-\d$/] },
  gunzip: COMPRESS_SPEC,
  zcat: COMPRESS_SPEC,
  compress: COMPRESS_SPEC,
  uncompress: COMPRESS_SPEC,
  zip: { shorts: 'r' },
  unzip: { shorts: 'dlt' },

  // shell
  alias: {},
  unalias: { shorts: 'a' },
  read: { shorts: 'pr', longs: ['--raw-input'] },
  exit: {},

  // bundle comandos chicos (placeholders + coreutils de examen)
  true: {},
  false: {},
  // yes: sin spec a propósito (exento, ver nota del encabezado).
  basename: { shorts: 'azs', longs: ['--multiple', '--zero', '--suffix'] },
  dirname: { shorts: 'z', longs: ['--zero'] },
  seq: { shorts: 'wfs', longs: ['--equal-width', '--format', '--separator'], patterns: [/^-\d+(\.\d+)?$/] },
  printenv: { shorts: '0', longs: ['--null'] },
  tac: { shorts: 's', longs: ['--separator'] },
  rev: {},
  nl: { shorts: 'bnwsv', longs: ['--body-numbering', '--number-format', '--number-width', '--number-separator', '--starting-line-number'], patterns: [/^-w\d+$/, /^-v\d+$/] },
  hostname: { shorts: 'sfdAy', longs: ['--short', '--fqdn', '--domain', '--all', '--alias'] },
  uname: { shorts: 'snrvmpioa', longs: ['--kernel-name', '--nodename', '--kernel-release', '--kernel-version', '--machine', '--processor', '--hardware-platform', '--operating-system', '--all'] },
  lsblk: { shorts: 'fldbp', longs: ['--fs-usage', '--list', '--nodeps', '--bytes', '--paths'] },
  last: { shorts: 'n', longs: ['--number'], patterns: [/^-n\d+$/, /^-\d+$/] },
  md5sum: { shorts: 'bctz', longs: ['--binary', '--check', '--text', '--zero', '--tag'] },
  sha256sum: { shorts: 'bctz', longs: ['--binary', '--check', '--text', '--zero', '--tag'] },
  pgrep: { shorts: 'filnoxcau', longs: ['--full', '--ignore-case', '--list-name', '--newest', '--oldest', '--exact', '--count', '--list-args', '--euid', '--uid'], patterns: [/^-u.+/] },
  pkill: { shorts: 'filnoxcau', longs: ['--full', '--ignore-case', '--list-name', '--newest', '--oldest', '--exact', '--count', '--list-args', '--euid', '--uid', '--signal'], patterns: [/^-u.+/, /^-\d+$/] },
};

function isAllowed(spec: FlagSpec, flag: string): boolean {
  if (spec.extra?.includes(flag)) return true;
  if (spec.patterns?.some((p) => p.test(flag))) return true;
  if (flag.startsWith('--')) {
    const base = flag.split('=')[0];
    return spec.longs?.includes(base) ?? false;
  }
  // Forma pegada con valor entero (`-n5`, `-k2`, `-d2026-01-01`): la
  // primera letra manda si el resto empieza con dígito, '+' o '='.
  const attached = flag.match(/^-([a-zA-Z])([0-9+=].*)$/);
  if (attached) return spec.shorts?.includes(attached[1]) ?? false;
  const single = flag.match(/^-([a-zA-Z0-9])$/);
  if (single) return spec.shorts?.includes(single[1]) ?? false;
  return false;
}

/** Primera flag no declarada para `name`, o null si todo está permitido / exento. */
export function firstUnknownFlag(name: string, flags: string[]): string | null {
  const spec = FLAG_SPECS[name];
  if (!spec) return null;
  return flags.find((f) => !isAllowed(spec, f)) ?? null;
}

/** Error de política listo para devolver al usuario, o null si no aplica. */
export function unknownFlagError(name: string, flags: string[]): CommandOutput | null {
  const flag = firstUnknownFlag(name, flags);
  if (!flag) return null;
  return {
    stdout: '',
    stderr: `${name}: opción desconocida '${flag}'`,
    exitCode: FLAG_SPECS[name].exitCode ?? 1,
  };
}
