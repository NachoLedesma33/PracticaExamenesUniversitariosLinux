import type { Challenge } from '../types';
import type { StoreType } from '../store/useTerminalStore';
import { fileExists, dirExists, fileContains, fileMode, allOf, sameInode, fileContentMatch } from '../utils/validators';
import { resolvePath } from '../utils';

const HOME = '/home/usuario';

function goHome(s: StoreType) { s.setCwd(HOME); }
function clean(paths: string[]) {
  return (s: StoreType) => { goHome(s); for (const p of paths) s.removeNode(p.startsWith('/') ? p : `${HOME}/${p}`); };
}
function writeFiles(files: Record<string, string>) {
  return (s: StoreType) => { goHome(s); for (const [p, c] of Object.entries(files)) s.createFile(p.startsWith('/') ? p : `${HOME}/${p}`, c); };
}
function compose(...fns: ((s: StoreType) => void)[]) { return (s: StoreType) => { for (const f of fns) f(s); }; }
function cleanAttrs(path: string, content: string) {
  return (s: StoreType) => {
    goHome(s);
    const abs = path.startsWith('/') ? path : `${HOME}/${path}`;
    const node = s.getNode(abs);
    if (node) s.setNode(abs, { ...node, content, attributes: [] });
    else s.createFile(abs, content);
  };
}
function appendPasswdUser(username: string) {
  return (s: StoreType) => {
    goHome(s);
    const n = s.getNode('/etc/passwd');
    if (!n) return;
    const lines = (n.content ?? '').split('\n').filter((l: string) => l.split(':')[0] !== username);
    lines.push(`${username}:x:1001:1000:${username}:/home/${username}:/bin/bash`);
    s.setNode('/etc/passwd', { ...n, content: lines.join('\n') + '\n' });
    const sh = s.getNode('/etc/shadow');
    if (sh && !(sh.content ?? '').includes(`${username}:`)) {
      s.setNode('/etc/shadow', { ...sh, content: (sh.content ?? '') + `${username}:!:19700:0:99999:7:::\n` });
    }
  };
}

export const AUDITORIA_CHALLENGES: Challenge[] = [
  // ============ MOTOR (F0) ============
  {
    id: 'mo-01', category: 'U3 - Expansión y Globs', difficulty: 'fácil',
    instruction: 'Listá únicamente los archivos `.txt` de `/home/usuario`, sin usar `find`.',
    hint: 'El shell expande el comodín `*.txt` antes de ejecutar `ls`.',
    solutionHint: 'ls *.txt', initialState: goHome,
    validationType: 'command', expectedCommandRegex: /^ls\s+\*\.txt/,
    commands: ['ls'],
  },
  {
    id: 'mo-02', category: 'U3 - Expansión y Globs', difficulty: 'medio',
    instruction: 'Copiá todos los archivos `.txt` de tu home al directorio `documentos/` en un solo comando.',
    hint: 'Un solo `cp` con el comodín `*.txt`.',
    solutionHint: 'cp *.txt documentos/',
    initialState: compose(clean(['documentos/datos.txt', 'documentos/practica.txt', 'documentos/datos.csv'])),
    validationType: 'state',
    validateState: allOf(
      fileExists('documentos/datos.txt'), fileExists('documentos/notas.txt'), fileExists('documentos/practica.txt'),
      (s) => s.getNode(resolvePath(s.cwd, 'documentos/datos.csv')) ? 'No se debió copiar datos.csv.' : null,
    ),
    commands: ['cp'],
  },
  {
    id: 'mo-03', category: 'U3 - Expansión y Globs', difficulty: 'medio',
    instruction: 'Mostrá las últimas 3 líneas de `/var/log/syslog` salteando el encabezado. Usá `tail -n +2` combinado con otro `tail`.',
    hint: 'Primero descartá la línea 1 con `tail -n +2` y después pedí las últimas 3.',
    solutionHint: 'tail -n +2 /var/log/syslog | tail -n 3', initialState: goHome,
    validationType: 'command', expectedCommandRegex: /^tail\s+-n\s+\+2.*\|.*tail\s+-n\s+3/,
    commands: ['tail'],
  },
  {
    id: 'mo-04', category: 'U3 - Expansión y Globs', difficulty: 'difícil',
    instruction: 'Mostrá los 3 usuarios con más procesos, sin contar la línea de encabezado de `ps`.',
    hint: 'Descartá el encabezado con `tail -n +2`, contá con `uniq -c` y ordená con `sort -nr`.',
    solutionHint: 'ps -ef | tail -n +2 | cut -c1-8 | sort | uniq -c | sort -nr | head -n 3', initialState: goHome,
    validationType: 'command', expectedCommandRegex: /ps\s+-ef.*tail\s+-n\s+\+2.*uniq\s+-c.*sort\s+-nr/,
    commands: ['ps', 'tail', 'cut', 'sort', 'uniq', 'head'],
  },
  {
    id: 'mo-05', category: 'U3 - Expansión y Globs', difficulty: 'difícil',
    instruction: 'Creá `resumen.txt` con la cantidad de archivos `.sh` que hay en todo `/home/usuario` (uno por línea, solo el número).',
    hint: 'Buscá con `find ... -name "*.sh"`, contá líneas con `wc -l` y guardá en `resumen.txt`.',
    solutionHint: 'find /home/usuario -type f -name "*.sh" | wc -l > resumen.txt',
    initialState: clean(['resumen.txt']),
    validationType: 'state', validateState: fileContains('resumen.txt', '3'),
    commands: ['find'],
  },

  // ============ VFS / TIPOS (F1) ============
  {
    id: 'vfs-01', category: 'U3 - Tipos de archivo y enlaces', difficulty: 'fácil',
    instruction: 'Listá solo los dispositivos de bloque de `/dev` (las líneas de `ls -l /dev` que empiezan con `b`).',
    hint: '`ls -l /dev | grep \'^b\'`.',
    solutionHint: "ls -l /dev | grep '^b'", initialState: goHome,
    validationType: 'command', expectedCommandRegex: /ls\s+-l\s+\/dev.*grep.*\^b/,
    commands: ['ls', 'grep'],
  },
  {
    id: 'vfs-02', category: 'U3 - Tipos de archivo y enlaces', difficulty: 'medio',
    instruction: 'Encontrá los dispositivos de carácter de `/dev` cuyos nombres empiecen con `tty`.',
    hint: 'Combiná `-type c` con `-name "tty*"`.',
    solutionHint: 'find /dev -type c -name "tty*"', initialState: goHome,
    validationType: 'command', expectedCommandRegex: /find\s+\/dev\s+-type\s+c.*-name/,
    commands: ['find'],
  },
  {
    id: 'vfs-03', category: 'U3 - Tipos de archivo y enlaces', difficulty: 'medio',
    instruction: 'Contá cuántas entradas hay de cada tipo en `/dev` usando el primer carácter de `ls -l`.',
    hint: '`cut -c1` sobre `ls -l /dev`, y contá repeticiones con `sort | uniq -c`.',
    solutionHint: 'ls -l /dev | cut -c1 | sort | uniq -c', initialState: goHome,
    validationType: 'command', expectedCommandRegex: /ls\s+-l\s+\/dev.*cut\s+-c1.*uniq\s+-c/,
    commands: ['ls', 'cut', 'sort', 'uniq'],
  },
  {
    id: 'vfs-04', category: 'U3 - Tipos de archivo y enlaces', difficulty: 'difícil',
    instruction: 'Calculá qué porcentaje de las entradas de `/home/usuario` son enlaces simbólicos. Escribí el resultado (solo el número) en `porcentaje.txt`.',
    hint: 'Total: `find /home/usuario -maxdepth 1 | tail -n +2 | wc -l`. Enlaces: `find ... -type l | wc -l`. Porcentaje con `$((enlaces * 100 / total))`.',
    solutionHint: "total=$(find /home/usuario -maxdepth 1 | wc -l)\nenlaces=$(find /home/usuario -maxdepth 1 -type l | wc -l)\necho $((enlaces * 100 / total)) > porcentaje.txt",
    initialState: clean(['porcentaje.txt']),
    validationType: 'both', expectedCommandRegex: /porcentaje\.txt/,
    validateState: fileContentMatch('porcentaje.txt', /^\d+\s*$/),
    commands: ['find', 'echo'],
  },
  {
    id: 'vfs-05', category: 'U3 - Tipos de archivo y enlaces', difficulty: 'fácil',
    instruction: 'Creá un enlace simbólico `enlace_datos` que apunte a `datos.txt`, y verificá con `ls -l` que empieza con `l`.',
    hint: '`ln -s datos.txt enlace_datos`.',
    solutionHint: 'ln -s datos.txt enlace_datos && ls -l enlace_datos',
    initialState: clean(['enlace_datos']),
    validationType: 'state',
    validateState: (s) => {
      const n = s.getNode(resolvePath(s.cwd, 'enlace_datos'));
      if (!n) return 'No existe enlace_datos.';
      if (n.type !== 'l') return 'enlace_datos no es un enlace simbólico (type !== l).';
      if (!String(n.linkTarget ?? '').includes('datos.txt')) return 'enlace_datos no apunta a datos.txt.';
      return null;
    },
    commands: ['ln'],
  },
  {
    id: 'vfs-06', category: 'U3 - Tipos de archivo y enlaces', difficulty: 'difícil',
    instruction: 'Mostrá todos los FIFOs y sockets de `/tmp` en una sola búsqueda con `find`.',
    hint: 'Podés usar `-type p -o -type s`.',
    solutionHint: 'find /tmp -type p -o -type s', initialState: goHome,
    validationType: 'command', expectedCommandRegex: /find\s+\/tmp.*-type\s+p.*-o.*-type\s+s/,
    commands: ['find'],
  },

  // ============ SCRIPTING I (F2) ============
  {
    id: 'sh1-01', category: 'U13 - Scripting Ejecutable', difficulty: 'fácil',
    instruction: 'Escribí un script que muestre el nombre del script, la cantidad de parámetros y el primer parámetro. **No uses `read`.** Se ejecuta como `./script.sh hola`.',
    hint: 'Usá `$0`, `$#` y `$1` con `echo`.',
    solutionHint: '#!/bin/bash\necho "Script: $0"\necho "Cantidad: $#"\necho "Primero: $1"',
    initialState: goHome, validationType: 'script', commands: ['echo'],
    scriptArgs: ['hola'], forbidRead: true,
    expectedStdout: ['Script: script.sh', 'Cantidad: 1', 'Primero: hola'],
  },
  {
    id: 'sh1-02', category: 'U13 - Scripting Ejecutable', difficulty: 'medio',
    instruction: 'Escribí un script que valide que se reciba exactamente un parámetro y que sea un archivo regular con permiso de escritura. Si falta el parámetro, mostrá el uso y salí con código 1. **No leas por teclado.** Se ejecuta con un archivo válido, por ejemplo `notas.txt`.',
    hint: 'Primero `[ $# -ne 1 ]`. Después `[ -f "$1" ] && [ -w "$1" ]`.',
    solutionHint: '#!/bin/bash\nif [ $# -ne 1 ]; then\n  echo "Uso: $0 archivo"\n  exit 1\nfi\nif [ -f "$1" ] && [ -w "$1" ]; then\n  echo "Archivo válido"\nelse\n  echo "No es archivo regular o no tiene escritura"\nfi',
    initialState: goHome, validationType: 'script', commands: ['echo'],
    scriptArgs: ['notas.txt'], forbidRead: true,
    expectedStdout: ['Archivo válido'],
  },
  {
    id: 'sh1-03', category: 'U13 - Scripting Ejecutable', difficulty: 'medio',
    instruction: 'Escribí un script que pida un número por teclado y muestre `positivo`, `cero` o `negativo` según corresponda.',
    hint: '`read -p` y luego `if [ "$n" -gt 0 ]` / `elif [ "$n" -eq 0 ]` / `else`.',
    solutionHint: '#!/bin/bash\nread -p "Número: " n\nif [ "$n" -gt 0 ]; then\n  echo "positivo"\nelif [ "$n" -eq 0 ]; then\n  echo "cero"\nelse\n  echo "negativo"\nfi',
    initialState: goHome, validationType: 'script', commands: ['echo', 'read'],
    scriptInput: ['5'], expectedStdout: ['positivo'],
  },
  {
    id: 'sh1-04', category: 'U13 - Scripting Ejecutable', difficulty: 'medio',
    instruction: 'Escribí un script que use una variable con valor por defecto: si `ENTORNO` no está definida, mostrá `produccion`; además mostrá la longitud de la cadena.',
    hint: '`entorno=${ENTORNO:-produccion}` y `${#entorno}`.',
    solutionHint: '#!/bin/bash\nentorno=${ENTORNO:-produccion}\necho "$entorno"\necho ${#entorno}',
    initialState: goHome, validationType: 'script', commands: ['echo'],
    expectedStdout: ['produccion', '10'],
  },
  {
    id: 'sh1-05', category: 'U13 - Scripting Ejecutable', difficulty: 'difícil',
    instruction: 'Dado un archivo recibido por parámetro (`datos.txt`), informá con `test` si existe, si es regular, si es directorio, si es enlace, si es legible, escribible y ejecutable.',
    hint: 'Una cadena de `if [ -e "$1" ]`, `[ -f "$1" ]`, `[ -d "$1" ]`, `[ -L "$1" ]`, `[ -r "$1" ]`, `[ -w "$1" ]`, `[ -x "$1" ]`.',
    solutionHint: '#!/bin/bash\nif [ -e "$1" ]; then\n  echo "existe"\nfi\nif [ -f "$1" ]; then\n  echo "es regular"\nelse\n  echo "no es regular"\nfi\nif [ -d "$1" ]; then\n  echo "es directorio"\nfi\nif [ -L "$1" ]; then\n  echo "es enlace"\nfi\nif [ -r "$1" ]; then\n  echo "legible"\nfi\nif [ -w "$1" ]; then\n  echo "escribible"\nfi\nif [ -x "$1" ]; then\n  echo "ejecutable"\nelse\n  echo "no ejecutable"\nfi',
    initialState: goHome, validationType: 'script', commands: ['echo'],
    scriptArgs: ['datos.txt'],
    expectedStdout: ['existe', 'es regular', 'legible', 'escribible'],
  },
  {
    id: 'sh1-06', category: 'U13 - Scripting Ejecutable', difficulty: 'fácil',
    instruction: 'Escribí un script que muestre el valor de `$?` después de ejecutar `ls /noexiste` (fallo) y después de `ls /` (exito).',
    hint: 'Después de cada `ls`, `echo "fallo=$?"` / `echo "exito=$?"`.',
    solutionHint: '#!/bin/bash\nls /noexiste\necho "fallo=$?"\nls /\necho "exito=$?"',
    initialState: goHome, validationType: 'script', commands: ['echo', 'ls'],
    expectedStdout: ['exito=0'], expectedStdoutRegex: /fallo=[1-9]\d*/,
  },
  // ============ SCRIPTING II (F3) ============
  {
    id: 'sh2-01', category: 'U13 - Scripting Ejecutable', difficulty: 'fácil',
    instruction: 'Armá un menú con `while true`, `case` y `break`. Opciones: 1) listar archivos, 2) mostrar fecha, 3) salir.',
    hint: 'Dentro del `while`, `read op` y `case $op in ... esac`. La opción 3 hace `break`.',
    solutionHint: '#!/bin/bash\nwhile true; do\n  echo "1) listar  2) fecha  3) salir"\n  read op\n  case $op in\n    1) ls ;;\n    2) date ;;\n    3) break ;;\n    *) echo "Opción inválida" ;;\n  esac\ndone',
    initialState: goHome, validationType: 'script', commands: ['echo', 'read', 'ls', 'date'],
    scriptInput: ['1', '2', '3'], expectedStdout: ['3) salir'],
  },
  {
    id: 'sh2-02', category: 'U13 - Scripting Ejecutable', difficulty: 'medio',
    instruction: 'Mejorá el menú anterior para que una opción inválida muestre el error y vuelva a pedir la opción, sin abortar. Salir con la opción 3.',
    hint: 'El patrón `*)` del `case` imprime `Opción inválida` y el `while` repite.',
    solutionHint: '#!/bin/bash\nwhile true; do\n  echo "1) listar  2) fecha  3) salir"\n  read op\n  case $op in\n    1) ls ;;\n    2) date ;;\n    3) break ;;\n    *) echo "Opción inválida" ;;\n  esac\ndone',
    initialState: goHome, validationType: 'script', commands: ['echo', 'read', 'ls', 'date'],
    scriptInput: ['x', '9', '3'], expectedStdout: ['Opción inválida'],
  },
  {
    id: 'sh2-03', category: 'U13 - Scripting Ejecutable', difficulty: 'medio',
    instruction: 'Escribí un script que pida un directorio por teclado hasta que exista, usando `until [ -d "$dir" ]`, y después lo muestre como `Directorio válido: <dir>`.',
    hint: 'Inicializá `dir` vacío y repetí el `read -p` dentro del `until`.',
    solutionHint: '#!/bin/bash\ndir=""\nuntil [ -d "$dir" ]; do\n  read -p "Directorio: " dir\ndone\necho "Directorio válido: $dir"',
    initialState: goHome, validationType: 'script', commands: ['echo', 'read'],
    scriptInput: ['/noexiste', '/tmp', '/etc'], expectedStdout: ['Directorio válido: /tmp'],
  },
  {
    id: 'sh2-04', category: 'U13 - Scripting Ejecutable', difficulty: 'difícil',
    instruction: 'Escribí un script que reciba uno o más nombres de usuario por parámetro. Para cada uno, verificá que **no** exista en `/etc/passwd`; si existe avisá `<usuario> ya existe`, si no `<usuario> disponible`. **No leas por teclado.** Se ejecuta con `usuario` y `ana`.',
    hint: '`for u in "$@"` con `grep -q "^$u:" /etc/passwd` dentro de un `if`. Si no hay parámetros, mostrales el uso y salí con 1.',
    solutionHint: '#!/bin/bash\nif [ $# -eq 0 ]; then\n  echo "Uso: $0 usuario..."\n  exit 1\nfi\nfor u in "$@"; do\n  if grep -q "^$u:" /etc/passwd; then\n    echo "$u ya existe"\n  else\n    echo "$u disponible"\n  fi\ndone',
    initialState: goHome, validationType: 'script', commands: ['echo', 'grep'],
    scriptArgs: ['usuario', 'ana'], forbidRead: true,
    expectedStdout: ['usuario ya existe', 'ana disponible'],
  },
  {
    id: 'sh2-05', category: 'U13 - Scripting Ejecutable', difficulty: 'difícil',
    instruction: 'Escribí un script que calcule el porcentaje de archivos regulares sobre el total de entradas del directorio `/tmp/datos8` (8 entradas, 5 regulares) y lo muestre como `62%`. Usá aritmética entera.',
    hint: 'Total de entradas con `find "$dir" -mindepth 1 -maxdepth 1 | wc -l` (sin -mindepth 1, find también cuenta el propio directorio), regulares con `-type f`, y `$((reg * 100 / total))`.',
    solutionHint: '#!/bin/bash\ndir=$1\ntotal=$(find "$dir" -mindepth 1 -maxdepth 1 | wc -l)\nreg=$(find "$dir" -mindepth 1 -maxdepth 1 -type f | wc -l)\necho "$((reg * 100 / total))%"',
    initialState: (s: StoreType) => {
      goHome(s);
      s.removeNode('/tmp/datos8');
      s.createDir('/tmp/datos8');
      for (let i = 1; i <= 5; i++) s.createFile(`/tmp/datos8/reg${i}.txt`, `regular ${i}\n`);
      for (let i = 1; i <= 3; i++) s.createDir(`/tmp/datos8/dir${i}`);
    },
    validationType: 'script', commands: ['find', 'echo'],
    scriptArgs: ['/tmp/datos8'], expectedStdout: ['62%'],
  },
  {
    id: 'sh2-06', category: 'U13 - Scripting Ejecutable', difficulty: 'difícil',
    instruction: 'Escribí un script que genere un top de usuarios con más procesos usando un pipeline de al menos 6 etapas sobre `ps -ef`, sin contar el encabezado.',
    hint: '`ps -ef | tail -n +2 | cut -c1-8 | sort | uniq -c | sort -nr | head -n 5`.',
    solutionHint: '#!/bin/bash\nps -ef | tail -n +2 | cut -c1-8 | sort | uniq -c | sort -nr | head -n 5',
    initialState: goHome, validationType: 'script', commands: ['ps'],
    expectedStdoutRegex: /\d+\s+\S+/,
  },

  // ============ COMPRESIÓN Y DIVISIÓN (F4) ============
  {
    id: 'cmp-01', category: 'U4 - Compresión y División', difficulty: 'fácil',
    instruction: 'Comprimí `notas.txt` con el mayor nivel de compresión posible.',
    hint: '`gzip -9 notas.txt`.',
    solutionHint: 'gzip -9 notas.txt',
    initialState: compose(clean(['notas.txt.gz']), writeFiles({ 'notas.txt': 'Apuntes de la materia Sistemas Operativos.\n' })),
    validationType: 'state',
    validateState: allOf(fileExists('notas.txt.gz'), (s) => s.getNode(resolvePath(s.cwd, 'notas.txt')) ? 'notas.txt debió desaparecer tras comprimir.' : null),
    commands: ['gzip'],
  },
  {
    id: 'cmp-02', category: 'U4 - Compresión y División', difficulty: 'fácil',
    instruction: 'Mostrá las primeras 2 líneas del contenido comprimido de `notas.txt.gz` sin descomprimirlo.',
    hint: '`zcat notas.txt.gz | head -n 2`.',
    solutionHint: 'zcat notas.txt.gz | head -n 2',
    initialState: writeFiles({ 'notas.txt.gz': 'GZ1:' + encodeURIComponent('Primera linea\nSegunda linea\nTercera linea\n') }),
    validationType: 'command', expectedCommandRegex: /zcat\s+notas\.txt\.gz.*head\s+-n\s+2/,
    commands: ['zcat', 'head'],
  },
  {
    id: 'cmp-03', category: 'U4 - Compresión y División', difficulty: 'medio',
    instruction: 'Creá `backup.tar.gz` con todo el contenido de `documentos/`, con salida detallada.',
    hint: '`tar czvf backup.tar.gz documentos/`.',
    solutionHint: 'tar czvf backup.tar.gz documentos/',
    initialState: clean(['backup.tar.gz', 'backup.tar']),
    validationType: 'state',
    validateState: (s) => {
      const txt = s.readFile(resolvePath(s.cwd, 'backup.tar.gz'));
      if (txt === null) return 'No existe backup.tar.gz.';
      if (!txt.startsWith('TAR1:')) return 'backup.tar.gz no es un tar válido.';
      return null;
    },
    commands: ['tar'],
  },
  {
    id: 'cmp-04', category: 'U4 - Compresión y División', difficulty: 'medio',
    instruction: 'Dividí `letras` en partes de 5 líneas cada una, con prefijo `parte_`.',
    hint: '`split -l 5 letras parte_`.',
    solutionHint: 'split -l 5 letras parte_',
    initialState: clean(['parte_aa', 'parte_ab', 'parte_ac', 'parte_ad', 'parte_ae', 'parte_af']),
    validationType: 'state',
    validateState: allOf(fileExists('parte_aa'), fileExists('parte_ab'), fileExists('parte_ac'), fileExists('parte_ad'), fileExists('parte_ae'), fileExists('parte_af')),
    commands: ['split'],
  },
  {
    id: 'cmp-05', category: 'U4 - Compresión y División', difficulty: 'medio',
    instruction: 'Reunificá las partes `parte_*` en `letras_reunidas` sin perder el orden. El resultado debe ser idéntico a `letras`.',
    hint: '`cat parte_* > letras_reunidas` (la expansión del comodín ordena por nombre).',
    solutionHint: 'cat parte_* > letras_reunidas',
    initialState: compose(
      clean(['letras_reunidas']),
      writeFiles({
        'parte_aa': 'a\nb\nc\nd\ne\nf\ng\nh\ni\nj\nk\nl\nm\nn\n',
        'parte_ab': 'ñ\no\np\nq\nr\ns\nt\nu\nv\nw\nx\ny\nz\n',
      }),
    ),
    validationType: 'state',
    validateState: (s) => {
      const orig = s.readFile(resolvePath(s.cwd, 'letras'));
      const rec = s.readFile(resolvePath(s.cwd, 'letras_reunidas'));
      if (rec === null) return 'No existe letras_reunidas.';
      if (rec !== orig) return 'letras_reunidas no coincide con letras.';
      return null;
    },
    commands: ['cat'],
  },
  {
    id: 'cmp-06', category: 'U4 - Compresión y División', difficulty: 'difícil',
    instruction: 'Agregá `nuevo.txt` al archivo `backup.tar` existente y después extraé todo en `/tmp/restore`.',
    hint: '`tar -rvf backup.tar nuevo.txt` y luego `tar -xvf backup.tar -C /tmp/restore`.',
    solutionHint: 'tar -rvf backup.tar nuevo.txt && mkdir -p /tmp/restore && tar -xvf backup.tar -C /tmp/restore',
    initialState: compose(
      (s: StoreType) => { goHome(s); s.removeNode('/tmp/restore'); },
      writeFiles({
        'backup.tar': 'TAR1:' + JSON.stringify({ entries: [{ path: 'viejo.txt', type: '-', content: 'contenido viejo\n' }] }),
        'nuevo.txt': 'contenido nuevo\n',
      }),
    ),
    validationType: 'state',
    validateState: allOf(fileExists('/tmp/restore/nuevo.txt'), fileExists('/tmp/restore/viejo.txt')),
    commands: ['tar'],
  },
  {
    id: 'cmp-07', category: 'U4 - Compresión y División', difficulty: 'difícil',
    instruction: 'Comprimí `informe.txt` con `compress`, listá su contenido con `zcat` y restaurá el original con `uncompress`. Al final debe quedar el `informe.txt` original.',
    hint: '`compress informe.txt && zcat informe.txt.Z && uncompress informe.txt.Z`.',
    solutionHint: 'compress informe.txt && zcat informe.txt.Z && uncompress informe.txt.Z',
    initialState: compose(clean(['informe.txt.Z']), writeFiles({ 'informe.txt': 'Informe final\nDatos sensibles\n' })),
    validationType: 'state',
    validateState: fileContains('informe.txt', 'Informe final'),
    commands: ['compress'],
  },

  // ============ FILTROS AVANZADOS (F5) ============
  {
    id: 'flt-01', category: 'U6 - Filtros Avanzados', difficulty: 'fácil',
    instruction: 'Convertí a mayúsculas todo el contenido de `notas.txt`.',
    hint: '`tr \'a-z\' \'A-Z\' < notas.txt`.',
    solutionHint: "tr 'a-z' 'A-Z' < notas.txt", initialState: goHome,
    validationType: 'command', expectedCommandRegex: /tr\s+['"]a-z['"]\s+['"]A-Z['"]/,
    commands: ['tr'],
  },
  {
    id: 'flt-02', category: 'U6 - Filtros Avanzados', difficulty: 'fácil',
    instruction: 'Reemplazá las secuencias de espacios múltiples por un solo espacio en `ps.txt`.',
    hint: '`tr -s \' \' < ps.txt`.',
    solutionHint: "tr -s ' ' < ps.txt",
    initialState: writeFiles({ 'ps.txt': 'usuario   pts/0    bash\nroot   tty1   login\n' }),
    validationType: 'command', expectedCommandRegex: /tr\s+-s\s+['"] ['"]/,
    commands: ['tr'],
  },
  {
    id: 'flt-03', category: 'U6 - Filtros Avanzados', difficulty: 'difícil',
    instruction: 'Mostrá el top 5 de usuarios con más procesos, sin contar el encabezado.',
    hint: 'Pipeline completo: `ps -ef | tail -n +2 | cut -c1-8 | sort | uniq -c | sort -nr | head -n 5`.',
    solutionHint: 'ps -ef | tail -n +2 | cut -c1-8 | sort | uniq -c | sort -nr | head -n 5', initialState: goHome,
    validationType: 'command', expectedCommandRegex: /ps\s+-ef.*uniq\s+-c.*sort\s+-nr.*head\s+-n\s+5/,
    commands: ['ps', 'tail', 'cut', 'sort', 'uniq', 'head'],
  },
  {
    id: 'flt-04', category: 'U6 - Filtros Avanzados', difficulty: 'medio',
    instruction: 'Buscá `linux` sin distinguir mayúsculas en `/var/log/syslog` y mostrá el número de línea.',
    hint: '`grep -n -i linux /var/log/syslog`.',
    solutionHint: 'grep -n -i linux /var/log/syslog', initialState: goHome,
    validationType: 'command', expectedCommandRegex: /grep\s+-n\s+-i/,
    commands: ['grep'],
  },
  {
    id: 'flt-05', category: 'U6 - Filtros Avanzados', difficulty: 'medio',
    instruction: 'Mostrá las líneas de `/etc/passwd` que empiezan con `root` o `usuario` usando expresiones regulares extendidas.',
    hint: '`egrep \'^(root|usuario):\' /etc/passwd`.',
    solutionHint: "egrep '^(root|usuario):' /etc/passwd", initialState: goHome,
    validationType: 'command', expectedCommandRegex: /egrep\s+.*\(root\|usuario\)/,
    commands: ['egrep'],
  },
  {
    id: 'flt-06', category: 'U6 - Filtros Avanzados', difficulty: 'medio',
    instruction: 'Buscá en `notas.txt` cualquiera de los patrones listados en `patrones.txt` (uno por línea).',
    hint: '`fgrep -f patrones.txt notas.txt`.',
    solutionHint: 'fgrep -f patrones.txt notas.txt',
    initialState: writeFiles({ 'patrones.txt': 'Apuntes\nmateria\n' }),
    validationType: 'command', expectedCommandRegex: /fgrep\s+-f\s+patrones\.txt/,
    commands: ['fgrep'],
  },
  {
    id: 'flt-07', category: 'U6 - Filtros Avanzados', difficulty: 'difícil',
    instruction: 'Encontrá archivos regulares de `/home` modificados en los últimos 7 días, sin bajar más de 2 niveles.',
    hint: '`find /home -maxdepth 2 -type f -mtime -7`.',
    solutionHint: 'find /home -maxdepth 2 -type f -mtime -7', initialState: goHome,
    validationType: 'command', expectedCommandRegex: /find\s+\/home\s+-maxdepth\s+2\s+-type\s+f\s+-mtime\s+-7/,
    commands: ['find'],
  },
  {
    id: 'flt-08', category: 'U6 - Filtros Avanzados', difficulty: 'difícil',
    instruction: 'Buscá el archivo con número de i-nodo `1003` dentro de `/home/usuario` y mostrá su ruta.',
    hint: '`find /home/usuario -inum 1003`.',
    solutionHint: 'find /home/usuario -inum 1003',
    initialState: (s: StoreType) => {
      goHome(s);
      const n = s.getNode('/home/usuario/notas.txt');
      if (n) s.setNode('/home/usuario/notas.txt', { ...n, inode: 1003 });
    },
    validationType: 'command', expectedCommandRegex: /find\s+\/home\/usuario\s+-inum\s+1003/,
    commands: ['find'],
  },
  {
    id: 'flt-09', category: 'U6 - Filtros Avanzados', difficulty: 'medio',
    instruction: 'Ordená `/etc/passwd` por UID numérico (campo 3, separador `:`) y mostrá los 3 últimos.',
    hint: '`sort -t: -k3 -n /etc/passwd | tail -n 3`.',
    solutionHint: 'sort -t: -k3 -n /etc/passwd | tail -n 3', initialState: goHome,
    validationType: 'command', expectedCommandRegex: /sort\s+-t:\s+-k3\s+-n.*tail\s+-n\s+3/,
    commands: ['sort', 'tail'],
  },
  {
    id: 'flt-10', category: 'U6 - Filtros Avanzados', difficulty: 'difícil',
    instruction: 'Verificá si `root` existe en `/etc/passwd` sin imprimir las líneas, y mostrá `OK` o `FAIL`.',
    hint: '`grep -q \'^root:\' /etc/passwd && echo OK || echo FAIL`.',
    solutionHint: "grep -q '^root:' /etc/passwd && echo OK || echo FAIL", initialState: goHome,
    validationType: 'command', expectedCommandRegex: /grep\s+-q.*&&\s*echo\s+OK\s*\|\|\s*echo\s+FAIL/,
    commands: ['grep', 'echo'],
  },
  {
    id: 'flt-11', category: 'U6 - Filtros Avanzados', difficulty: 'fácil',
    instruction: 'Mostrá solo los primeros 5 caracteres de cada línea de `/etc/passwd`.',
    hint: '`cut -c1-5 /etc/passwd`.',
    solutionHint: 'cut -c1-5 /etc/passwd', initialState: goHome,
    validationType: 'command', expectedCommandRegex: /cut\s+-c1-5/,
    commands: ['cut'],
  },
  {
    id: 'flt-12', category: 'U6 - Filtros Avanzados', difficulty: 'medio',
    instruction: 'Contá cuántas veces se repite cada línea de `notas.txt` y mostrá las 2 más frecuentes.',
    hint: '`uniq -c notas.txt | sort -nr | head -n 2` (las líneas deben estar ordenadas para `uniq`).',
    solutionHint: 'uniq -c notas.txt | sort -nr | head -n 2', initialState: goHome,
    validationType: 'command', expectedCommandRegex: /uniq\s+-c.*sort\s+-nr.*head\s+-n\s+2/,
    commands: ['uniq', 'sort', 'head'],
  },
  {
    id: 'flt-13', category: 'U5 - Comparación de Archivos', difficulty: 'medio',
    instruction: 'Compará byte a byte `cmp_a.txt` y `cmp_b.txt` listando **todos** los bytes distintos con `cmp -l`.',
    hint: '`cmp -l cmp_a.txt cmp_b.txt` (número de byte y valores octales).',
    solutionHint: 'cmp -l cmp_a.txt cmp_b.txt',
    initialState: writeFiles({ 'cmp_a.txt': 'hola\n', 'cmp_b.txt': 'holaX\n' }),
    validationType: 'command', expectedCommandRegex: /cmp\s+-l\s+cmp_a\.txt\s+cmp_b\.txt/,
    commands: ['cmp'],
  },
  // ============ SEGURIDAD Y ATRIBUTOS (F6) ============
  {
    id: 'sec-01', category: 'U7 - Atributos y Seguridad', difficulty: 'fácil',
    instruction: 'Mostrá la máscara de permisos actual.',
    hint: '`umask` sin argumentos.',
    solutionHint: 'umask', initialState: goHome,
    validationType: 'command', expectedCommandRegex: /^umask$/,
    commands: ['umask'],
  },
  {
    id: 'sec-02', category: 'U7 - Atributos y Seguridad', difficulty: 'medio',
    instruction: 'Cambiá la máscara a `027` y creá `privado.txt`. Verificá que el grupo no tenga permisos de escritura ni lectura.',
    hint: '`umask 027 && touch privado.txt`. El modo esperado es `rw-r-----`.',
    solutionHint: 'umask 027 && touch privado.txt',
    initialState: compose(clean(['privado.txt']), (s: StoreType) => { goHome(s); s.updateSession?.({ umask: '022' }); }),
    validationType: 'state', validateState: fileMode('privado.txt', 'rw-r-----'),
    commands: ['umask'],
  },
  {
    id: 'sec-03', category: 'U7 - Atributos y Seguridad', difficulty: 'medio',
    instruction: 'Volvé inmutable `importante.txt`, comprobá con `lsattr` y verificá que `rm` falle (el archivo debe seguir existiendo).',
    hint: '`chattr +i importante.txt && lsattr importante.txt; rm importante.txt; echo bloqueado`.',
    solutionHint: 'chattr +i importante.txt && lsattr importante.txt; rm importante.txt; echo bloqueado',
    initialState: cleanAttrs('importante.txt', 'datos importantes\n'),
    validationType: 'state',
    validateState: (s) => {
      const n = s.getNode(resolvePath(s.cwd, 'importante.txt'));
      if (!n) return 'importante.txt no existe (el rm no debió poder borrarlo).';
      if (!(n.attributes ?? []).includes('i')) return 'importante.txt no tiene el atributo inmutable (i).';
      return null;
    },
    commands: ['chattr'],
  },
  {
    id: 'sec-04', category: 'U7 - Atributos y Seguridad', difficulty: 'difícil',
    instruction: 'Marcá `log.txt` como solo-append. Agregá la línea `linea-nueva` con `>>` y comprobá que sobrescribir con `>` falle. Al final, quitale el atributo.',
    hint: '`chattr +a log.txt && echo "linea-nueva" >> log.txt; echo "otra" > log.txt; chattr -a log.txt; echo listo`.',
    solutionHint: 'chattr +a log.txt && echo "linea-nueva" >> log.txt; echo "otra" > log.txt; chattr -a log.txt; echo listo',
    initialState: cleanAttrs('log.txt', 'base\n'),
    validationType: 'state',
    validateState: allOf(
      fileContains('log.txt', 'linea-nueva'),
      (s) => {
        const t = s.readFile(resolvePath(s.cwd, 'log.txt')) ?? '';
        return t.includes('otra') ? 'La sobrescritura con > debió fallar (solo-append activo).' : null;
      },
    ),
    commands: ['chattr'],
  },
  {
    id: 'sec-05', category: 'U7 - Atributos y Seguridad', difficulty: 'difícil',
    instruction: 'Aplicá `754` a `proyecto` y después el equivalente simbólico `u=rwx,g=rx,o=`. Verificá que el modo final sea el mismo.',
    hint: '`chmod 754 proyecto && chmod u=rwx,g=rx,o= proyecto && ls -ld proyecto`.',
    solutionHint: 'chmod 754 proyecto && chmod u=rwx,g=rx,o= proyecto && ls -ld proyecto',
    initialState: (s: StoreType) => { goHome(s); if (!s.getNode('/home/usuario/proyecto')) s.createDir('/home/usuario/proyecto'); },
    validationType: 'state',
    validateState: allOf(dirExists('proyecto'), fileMode('proyecto', 'rwxr-x---')),
    commands: ['chmod'],
  },
  {
    id: 'sec-06', category: 'U7 - Atributos y Seguridad', difficulty: 'fácil',
    instruction: 'Mostrá solo la línea del directorio `/home/usuario`, no su contenido.',
    hint: '`ls -ld /home/usuario`.',
    solutionHint: 'ls -ld /home/usuario', initialState: goHome,
    validationType: 'command', expectedCommandRegex: /ls\s+-ld\s+\/home\/usuario/,
    commands: ['ls'],
  },
  {
    id: 'sec-07', category: 'U7 - Atributos y Seguridad', difficulty: 'medio',
    instruction: 'Borrá `viejo.txt` pidiendo confirmación. Cuando pregunte, respondé `s`.',
    hint: '`rm -i viejo.txt` y después escribí `s`.',
    solutionHint: 'rm -i viejo.txt',
    initialState: writeFiles({ 'viejo.txt': 'contenido viejo\n' }),
    validationType: 'state',
    validateState: (s) => s.getNode(resolvePath(s.cwd, 'viejo.txt')) ? 'viejo.txt todavía existe.' : null,
    commands: ['rm'],
  },
  {
    id: 'sec-08', category: 'U7 - Atributos y Seguridad', difficulty: 'medio',
    instruction: 'Cambiá la contraseña de `usuario` con `passwd`. En este simulador debe actualizarse `/etc/shadow`.',
    hint: '`passwd usuario`.',
    solutionHint: 'passwd usuario',
    initialState: (s: StoreType) => {
      goHome(s);
      const n = s.getNode('/etc/shadow');
      if (n) {
        const lines = (n.content ?? '').split('\n').map((l: string) => {
          const p = l.split(':');
          if (p[0] === 'usuario') p[1] = '!';
          return p.join(':');
        });
        s.setNode('/etc/shadow', { ...n, content: lines.join('\n') });
      }
    },
    validationType: 'state',
    validateState: fileContentMatch('/etc/shadow', /^usuario:\$6\$simulado/m),
    commands: ['passwd'],
  },

  // ============ SESIÓN Y PROCESOS (F7) ============
  {
    id: 'ses-01', category: 'U2 - Sesión y Procesos', difficulty: 'fácil',
    instruction: 'Mostrá los usuarios conectados al sistema.',
    hint: '`who`.',
    solutionHint: 'who', initialState: goHome,
    validationType: 'command', expectedCommandRegex: /^who$/,
    commands: ['who'],
  },
  {
    id: 'ses-02', category: 'U2 - Sesión y Procesos', difficulty: 'fácil',
    instruction: 'Mostrá el detalle del usuario `usuario`.',
    hint: '`finger usuario`.',
    solutionHint: 'finger usuario', initialState: goHome,
    validationType: 'command', expectedCommandRegex: /^finger\s+usuario/,
    commands: ['finger'],
  },
  {
    id: 'ses-03', category: 'U2 - Sesión y Procesos', difficulty: 'medio',
    instruction: 'Programá un reinicio dentro de 10 minutos con el mensaje `mantenimiento`. Después cancelalo.',
    hint: '`shutdown -r +10 "mantenimiento" && shutdown -c`.',
    solutionHint: 'shutdown -r +10 "mantenimiento" && shutdown -c',
    initialState: (s: StoreType) => { goHome(s); s.updateSession?.({ scheduledShutdown: null }); },
    validationType: 'state',
    validateState: (s) => s.scheduledShutdown ? 'El apagado/reinicio sigue programado; cancelalo con shutdown -c.' : null,
    commands: ['shutdown'],
  },
  {
    id: 'ses-04', category: 'U2 - Sesión y Procesos', difficulty: 'medio',
    instruction: 'Mostrá solo los procesos del usuario `usuario`.',
    hint: '`ps -u usuario`.',
    solutionHint: 'ps -u usuario', initialState: goHome,
    validationType: 'command', expectedCommandRegex: /ps\s+-u\s+usuario/,
    commands: ['ps'],
  },
  {
    id: 'ses-05', category: 'U2 - Sesión y Procesos', difficulty: 'difícil',
    instruction: 'Contá cuántos procesos hay en el sistema sin imprimir el encabezado.',
    hint: '`ps -ef --no-headers | wc -l`.',
    solutionHint: 'ps -ef --no-headers | wc -l', initialState: goHome,
    validationType: 'command', expectedCommandRegex: /ps\s+-ef\s+--no-headers.*wc\s+-l/,
    commands: ['ps', 'wc'],
  },
  {
    id: 'ses-06', category: 'U2 - Sesión y Procesos', difficulty: 'difícil',
    instruction: 'Programá `ps -ef > /tmp/procesos.txt` para dentro de 30 minutos y listá la cola con `atq`.',
    hint: 'Pasale el comando por stdin: `echo "ps -ef > /tmp/procesos.txt" | at now + 30 minutes && atq`.',
    solutionHint: 'echo "ps -ef > /tmp/procesos.txt" | at now + 30 minutes && atq',
    initialState: (s: StoreType) => { goHome(s); s.updateSession?.({ atJobs: [] }); },
    validationType: 'state',
    validateState: (s) => {
      const jobs = s.atJobs ?? [];
      if (jobs.length < 1) return 'La cola de at está vacía.';
      if (!jobs.some((j) => String(j.cmd).includes('ps -ef'))) return 'Ningún trabajo de at contiene ps -ef.';
      return null;
    },
    commands: ['echo', 'at'],
  },
  {
    id: 'ses-07', category: 'U2 - Sesión y Procesos', difficulty: 'fácil',
    instruction: 'Cerrá la sesión actual.',
    hint: '`logout`.',
    solutionHint: 'logout',
    initialState: (s: StoreType) => { goHome(s); s.setUser?.('usuario'); },
    validationType: 'state',
    validateState: (s) => s.user ? 'La sesión sigue abierta.' : null,
    commands: ['logout'],
  },

  // ============ MEMORIA, DISCOS E IMPRESIÓN (F8) ============
  {
    id: 'mem-01', category: 'U9 - Memoria', difficulty: 'fácil',
    instruction: 'Mostrá el tamaño total de `proyectos` en formato legible, sin listar subdirectorios.',
    hint: '`du -sh proyectos`.',
    solutionHint: 'du -sh proyectos', initialState: goHome,
    validationType: 'command', expectedCommandRegex: /du\s+-sh\s+proyectos/,
    commands: ['du'],
  },
  {
    id: 'mem-02', category: 'U9 - Memoria', difficulty: 'medio',
    instruction: 'Mostrá el tamaño de `proyectos` en bytes y en kilobytes.',
    hint: '`du -sb proyectos && du -sk proyectos`.',
    solutionHint: 'du -sb proyectos && du -sk proyectos', initialState: goHome,
    validationType: 'command', expectedCommandRegex: /du\s+-sb\s+proyectos\s*&&\s*du\s+-sk\s+proyectos/,
    commands: ['du'],
  },
  {
    id: 'mem-03', category: 'U9 - Memoria', difficulty: 'difícil',
    instruction: 'Mostrá los directorios que más ocupan dentro de `/home/usuario`, sin bajar más de un nivel, ordenados de mayor a menor.',
    hint: '`du --max-depth=1 /home/usuario | sort -nr | head -n 4`.',
    solutionHint: 'du --max-depth=1 /home/usuario | sort -nr | head -n 4', initialState: goHome,
    validationType: 'command', expectedCommandRegex: /du\s+--max-depth=1\s+\/home\/usuario.*sort\s+-nr/,
    commands: ['du', 'sort', 'head'],
  },
  {
    id: 'mem-04', category: 'U10 - Discos e Impresión', difficulty: 'medio',
    instruction: 'Mostrá el uso de i-nodos del sistema y el uso en megabytes.',
    hint: '`df -i && df -m`.',
    solutionHint: 'df -i && df -m', initialState: goHome,
    validationType: 'command', expectedCommandRegex: /df\s+-i\s*&&\s*df\s+-m/,
    commands: ['df'],
  },
  {
    id: 'mem-05', category: 'U9 - Memoria', difficulty: 'medio',
    instruction: 'Mostrá la memoria en megabytes con dos muestras separadas por 2 segundos.',
    hint: '`free -m -s 2`.',
    solutionHint: 'free -m -s 2', initialState: goHome,
    validationType: 'command', expectedCommandRegex: /free\s+-m\s+-s\s+2/,
    commands: ['free'],
  },
  {
    id: 'mem-06', category: 'U10 - Discos e Impresión', difficulty: 'medio',
    instruction: 'Mostrá solo los sistemas de archivos ext4 montados.',
    hint: '`mount -t ext4`.',
    solutionHint: 'mount -t ext4', initialState: goHome,
    validationType: 'command', expectedCommandRegex: /mount\s+-t\s+ext4/,
    commands: ['mount'],
  },
  {
    id: 'mem-07', category: 'U10 - Discos e Impresión', difficulty: 'difícil',
    instruction: 'Remontá `/` en solo lectura, desmontá el pendrive `/media/KINGSTON` y después desmontá todo lo desmontable.',
    hint: '`mount -o remount,ro / && umount /media/KINGSTON && umount -a`.',
    solutionHint: 'mount -o remount,ro / && umount /media/KINGSTON && umount -a',
    initialState: (s: StoreType) => {
      goHome(s);
      const mounts = [...(s.mounts ?? [])];
      if (!mounts.some((m) => m.target === '/media/KINGSTON')) {
        mounts.push({ source: '/dev/sdc1', target: '/media/KINGSTON', type: 'vfat', options: 'rw' });
      }
      const root = mounts.find((m) => m.target === '/');
      if (root) root.options = String(root.options).replace(/\bro\b/g, 'rw');
      s.updateSession?.({ mounts });
    },
    validationType: 'state',
    validateState: (s) => {
      const mounts = s.mounts ?? [];
      if (mounts.some((m) => m.target === '/media/KINGSTON')) return 'El pendrive KINGSTON sigue montado.';
      const root = mounts.find((m) => m.target === '/');
      if (root && !String(root.options).includes('ro')) return 'El sistema raíz no quedó en solo lectura.';
      return null;
    },
    commands: ['mount'],
  },
  {
    id: 'mem-08', category: 'U10 - Discos e Impresión', difficulty: 'difícil',
    instruction: 'Listá las particiones del disco y formateá `/dev/sdb1` como ext4.',
    hint: '`fdisk -l && mke2fs -t ext4 /dev/sdb1`.',
    solutionHint: 'fdisk -l && mke2fs -t ext4 /dev/sdb1', initialState: goHome,
    validationType: 'both', expectedCommandRegex: /fdisk\s+-l.*mke2fs\s+-t\s+ext4\s+\/dev\/sdb1/,
    validateState: (s) => {
      const formatted = (s.formattedDevices ?? []).some((f) => f.device === '/dev/sdb1' && f.type === 'ext4');
      const mounts = (s.mounts ?? []).some((m) => m.source === '/dev/sdb1' && m.type === 'ext4' && m.target !== '');
      return formatted || mounts ? null : 'No se registró el formateo de /dev/sdb1 como ext4.';
    },
    commands: ['fdisk', 'mke2fs'],
  },
  {
    id: 'mem-09', category: 'U10 - Discos e Impresión', difficulty: 'fácil',
    instruction: 'Forzá el volcado de buffers a disco.',
    hint: '`sync` (no imprime nada).',
    solutionHint: 'sync', initialState: goHome,
    validationType: 'command', expectedCommandRegex: /^sync$/,
    commands: ['sync'],
  },
  {
    id: 'mem-10', category: 'U10 - Discos e Impresión', difficulty: 'medio',
    instruction: 'Mandá `informe.txt` a la impresora `laser`, listá la cola y cancelá el trabajo enviado.',
    hint: '`lpr -P laser informe.txt && lpq && lprm 1` (el primer trabajo tiene id 1).',
    solutionHint: 'lpr -P laser informe.txt && lpq && lprm 1',
    initialState: compose(writeFiles({ 'informe.txt': 'Informe para imprimir\n' }), (s: StoreType) => { goHome(s); s.updateSession?.({ printQueue: [] }); }),
    validationType: 'state',
    validateState: (s) => (s.printQueue ?? []).length > 0 ? 'La cola de impresión no quedó vacía.' : null,
    commands: ['lpr'],
  },
  // ============ USUARIOS, GRUPOS Y COMUNICACIÓN (F9) ============
  {
    id: 'usr-01', category: 'U11 - Usuarios y Grupos', difficulty: 'fácil',
    instruction: 'Creá el usuario `ana` con `adduser`, con home y shell `/bin/bash`.',
    hint: '`adduser ana`.',
    solutionHint: 'adduser ana',
    initialState: compose(clean(['/home/ana']), appendPasswdUserRemover('ana')),
    validationType: 'state',
    validateState: allOf(fileContentMatch('/etc/passwd', /^ana:x:\d+:\d+:[^\n]*:\/home\/ana:\/bin\/bash$/m), dirExists('/home/ana')),
    commands: ['adduser'],
  },
  {
    id: 'usr-02', category: 'U11 - Usuarios y Grupos', difficulty: 'medio',
    instruction: 'Creá `ana` con UID 1010, grupo primario `curso`, home `/home/ana`, comentario `Ana Perez`, shell `/bin/bash` y fecha de expiración 2027-12-31.',
    hint: '`useradd -u 1010 -g curso -d /home/ana -m -c "Ana Perez" -s /bin/bash -e 2027-12-31 ana`.',
    solutionHint: 'useradd -u 1010 -g curso -d /home/ana -m -c "Ana Perez" -s /bin/bash -e 2027-12-31 ana',
    initialState: compose(clean(['/home/ana']), appendPasswdUserRemover('ana')),
    validationType: 'state',
    validateState: fileContentMatch('/etc/passwd', /^ana:x:1010:\d+:Ana Perez:\/home\/ana:\/bin\/bash$/m),
    commands: ['useradd'],
  },
  {
    id: 'usr-03', category: 'U11 - Usuarios y Grupos', difficulty: 'medio',
    instruction: 'Cambiale el shell a `ana` por `/bin/sh`.',
    hint: '`chsh -s /bin/sh ana`.',
    solutionHint: 'chsh -s /bin/sh ana',
    initialState: appendPasswdUser('ana'),
    validationType: 'state',
    validateState: fileContentMatch('/etc/passwd', /^ana:[^\n]*:\/bin\/sh$/m),
    commands: ['chsh'],
  },
  {
    id: 'usr-04', category: 'U11 - Usuarios y Grupos', difficulty: 'medio',
    instruction: 'Creá el grupo `ventas` con GID 600 y después eliminálo.',
    hint: '`groupadd -g 600 ventas && groupdel ventas`.',
    solutionHint: 'groupadd -g 600 ventas && groupdel ventas',
    initialState: (s: StoreType) => {
      goHome(s);
      const n = s.getNode('/etc/group');
      if (n) s.setNode('/etc/group', { ...n, content: (n.content ?? '').split('\n').filter((l: string) => l.split(':')[0] !== 'ventas').join('\n') });
    },
    validationType: 'state',
    validateState: (s) => {
      const t = s.readFile('/etc/group') ?? '';
      return /^ventas:/m.test(t) ? 'El grupo ventas sigue existiendo.' : null;
    },
    commands: ['groupadd'],
  },
  {
    id: 'usr-05', category: 'U11 - Usuarios y Grupos', difficulty: 'difícil',
    instruction: 'Agregá `ana` (y a tu usuario actual) al grupo `curso`, verificá con `groups` y cambiá el grupo efectivo con `newgrp curso`.',
    hint: '`usermod -aG curso ana && usermod -aG curso usuario && groups ana && newgrp curso`.',
    solutionHint: 'usermod -aG curso ana && usermod -aG curso usuario && groups ana && newgrp curso',
    initialState: appendPasswdUser('ana'),
    validationType: 'state',
    validateState: (s) => {
      const t = s.readFile('/etc/group') ?? '';
      const line = t.split('\n').find((l: string) => l.split(':')[0] === 'curso') ?? '';
      if (!line.split(':')[3]?.split(',').includes('ana')) return 'ana no quedó agregada al grupo curso.';
      if (s.effectiveGroup !== 'curso') return 'El grupo efectivo no cambió a curso.';
      return null;
    },
    commands: ['usermod'],
  },
  {
    id: 'usr-06', category: 'U11 - Usuarios y Grupos', difficulty: 'medio',
    instruction: 'Mostrá todos los grupos a los que pertenece `usuario`.',
    hint: '`groups usuario`.',
    solutionHint: 'groups usuario', initialState: goHome,
    validationType: 'command', expectedCommandRegex: /^groups\s+usuario/,
    commands: ['groups'],
  },
  {
    id: 'usr-07', category: 'U12 - Comunicación', difficulty: 'medio',
    instruction: 'Bloqueá los mensajes con `mesg n`, intentá escribirle a `usuario` (debe fallar), después habilitá con `mesg y` y volvé a escribirle.',
    hint: '`mesg n; write usuario "hola"; mesg y && write usuario "hola"`.',
    solutionHint: 'mesg n; write usuario "hola"; mesg y && write usuario "hola"',
    initialState: (s: StoreType) => { goHome(s); s.updateSession?.({ mesgEnabled: true, mailboxes: {} }); },
    validationType: 'state',
    validateState: (s) => {
      if (!s.mesgEnabled) return 'Los mensajes quedaron deshabilitados (mesg y).';
      if (!String(s.mailboxes?.usuario ?? '').includes('hola')) return 'El segundo write no llegó a usuario.';
      return null;
    },
    commands: ['mesg'],
  },
  {
    id: 'usr-08', category: 'U12 - Comunicación', difficulty: 'medio',
    instruction: 'Mandá un correo con asunto `Aviso` a `ana` leyendo el cuerpo de `aviso.txt`.',
    hint: '`mail -s "Aviso" ana < aviso.txt`.',
    solutionHint: 'mail -s "Aviso" ana < aviso.txt',
    initialState: compose(writeFiles({ 'aviso.txt': 'Reunion manana a las 10\n' }), (s: StoreType) => { goHome(s); s.updateSession?.({ mailboxes: {} }); }),
    validationType: 'state',
    validateState: (s) => {
      const box = String(s.mailboxes?.ana ?? '');
      if (!box.includes('Aviso')) return 'El buzón de ana no contiene el asunto Aviso.';
      if (!box.includes('Reunion manana')) return 'El buzón de ana no contiene el cuerpo.';
      return null;
    },
    commands: ['mail'],
  },
  {
    id: 'usr-09', category: 'U11 - Usuarios y Grupos', difficulty: 'difícil',
    instruction: 'Escribí un script que pida un nombre de usuario por teclado hasta que **no** exista en `/etc/passwd`; después creálo con `useradd -m`.',
    hint: 'Inicializá `u=usuario`, repetí con `until ! grep -q "^$u:" /etc/passwd`, y al salir `useradd -m "$u"`.',
    solutionHint: '#!/bin/bash\nu=usuario\nuntil ! grep -q "^$u:" /etc/passwd; do\n  read -p "Usuario: " u\ndone\nuseradd -m "$u"',
    initialState: appendPasswdUserRemover('ana'),
    validationType: 'script', commands: ['read', 'useradd'],
    scriptInput: ['usuario', 'ana'],
    expectedStdoutRegex: /[\s\S]*$/,
    validateState: fileContentMatch('/etc/passwd', /^ana:/m),
  },

  // ============ INTEGRADORES (F10) ============
  {
    id: 'fin-01', category: 'Integradores', difficulty: 'medio',
    instruction: 'Generá `reporte.txt` con tres líneas: `usuarios: <n>` (cantidad de líneas de `/etc/passwd`), `grupos: <n>` (cantidad de líneas de `/etc/group`) y `archivos: <n>` (cantidad de archivos regulares en `/home/usuario`).',
    hint: 'Contá con `grep -c \'\' /etc/passwd` y `find /home/usuario -type f | wc -l`, guardando cada línea con `echo ... >> reporte.txt`.',
    solutionHint: "echo \"usuarios: $(grep -c '' /etc/passwd)\" > reporte.txt && echo \"grupos: $(grep -c '' /etc/group)\" >> reporte.txt && echo \"archivos: $(find /home/usuario -type f | wc -l)\" >> reporte.txt",
    initialState: clean(['reporte.txt']),
    validationType: 'both', expectedCommandRegex: /reporte\.txt/,
    validateState: allOf(fileContains('reporte.txt', 'usuarios:'), fileContains('reporte.txt', 'grupos:'), fileContains('reporte.txt', 'archivos:')),
    commands: ['echo'],
  },
  {
    id: 'fin-02', category: 'Integradores', difficulty: 'difícil',
    instruction: 'Escribí un menú de administración con `while true` y `case`: 1) crear usuario (pedir nombre y hacer `useradd -m`), 2) crear grupo (pedir nombre y hacer `groupadd`), 3) listar usuarios (`cut -d: -f1 /etc/passwd`), 4) salir. Las opciones inválidas deben mostrar `Opción inválida` y volver al menú.',
    hint: 'Cada opción usa `read` para el dato que necesita. La opción 4 hace `break`.',
    solutionHint: '#!/bin/bash\nwhile true; do\n  echo "1) crear usuario  2) crear grupo  3) listar usuarios  4) salir"\n  read op\n  case $op in\n    1) read -p "Usuario: " u; useradd -m "$u" ;;\n    2) read -p "Grupo: " g; groupadd "$g" ;;\n    3) cut -d: -f1 /etc/passwd ;;\n    4) break ;;\n    *) echo "Opción inválida" ;;\n  esac\ndone',
    initialState: goHome, validationType: 'script', commands: ['read'],
    scriptInput: ['1', 'pepe', '2', 'grupo1', '3', 'x', '4'],
    expectedStdout: ['Opción inválida', 'pepe'],
    validateState: allOf(fileContentMatch('/etc/passwd', /^pepe:/m), fileContentMatch('/etc/group', /^grupo1:/m)),
  },
  {
    id: 'fin-03', category: 'Integradores', difficulty: 'difícil',
    instruction: 'Calculá el porcentaje de uso de `/home` con `df`, extraé el campo `Uso%` y guardalo en `uso_home.txt` (solo el número con `%`).',
    hint: '`df -h /home | tail -n 1 | tr -s \' \' | cut -d \' \' -f6 > uso_home.txt` (el campo 6 es `Uso%`).',
    solutionHint: "df -h /home | tail -n 1 | tr -s ' ' | cut -d ' ' -f6 > uso_home.txt",
    initialState: clean(['uso_home.txt']),
    validationType: 'both', expectedCommandRegex: /df\s+-h\s+\/home.*cut/,
    validateState: fileContentMatch('uso_home.txt', /^\d+%?\s*$/),
    commands: ['df'],
  },
  {
    id: 'fin-04', category: 'Integradores', difficulty: 'difícil',
    instruction: 'Backup completo: comprimí `documentos/` en `backup.tar.gz`, dividí el archivo en partes de 1 KB con prefijo `parte_` y reunificá las partes en `backup_reunido.tar.gz`. El reunido debe ser idéntico al original.',
    hint: '`tar czf backup.tar.gz documentos/ && split -b 1024 backup.tar.gz parte_ && cat parte_* > backup_reunido.tar.gz`.',
    solutionHint: 'tar czf backup.tar.gz documentos/ && split -b 1024 backup.tar.gz parte_ && cat parte_* > backup_reunido.tar.gz',
    initialState: clean(['backup.tar.gz', 'backup_reunido.tar.gz', 'parte_aa', 'parte_ab', 'parte_ac', 'parte_ad', 'parte_ae', 'parte_af', 'parte_ag', 'parte_ah', 'parte_ai', 'parte_aj']),
    validationType: 'state',
    validateState: (s) => {
      const orig = s.readFile(resolvePath(s.cwd, 'backup.tar.gz'));
      const rec = s.readFile(resolvePath(s.cwd, 'backup_reunido.tar.gz'));
      if (rec === null) return 'No existe backup_reunido.tar.gz.';
      if (orig === null) return 'No existe backup.tar.gz.';
      if (rec !== orig && rec !== orig + '\n') return 'El archivo reunido no coincide con el backup original.';
      return null;
    },
    commands: ['tar'],
  },
  {
    id: 'fin-05', category: 'Integradores', difficulty: 'difícil',
    instruction: 'Demostrá la diferencia entre enlace duro y simbólico: creá `duro` como enlace duro de `datos.txt` y `blando` como enlace simbólico, y mostrá con `ls -li` que el duro comparte i-nodo y el simbólico tiene i-nodo propio.',
    hint: '`ln datos.txt duro && ln -s datos.txt blando && ls -li datos.txt duro blando`.',
    solutionHint: 'ln datos.txt duro && ln -s datos.txt blando && ls -li datos.txt duro blando',
    initialState: clean(['duro', 'blando']),
    validationType: 'both', expectedCommandRegex: /ln\s+datos\.txt\s+duro.*ln\s+-s/,
    validateState: allOf(
      sameInode('datos.txt', 'duro'),
      (s) => {
        const b = s.getNode(resolvePath(s.cwd, 'blando'));
        if (!b) return 'No existe blando.';
        if (b.type !== 'l') return 'blando no es un enlace simbólico.';
        const d = s.getNode(resolvePath(s.cwd, 'datos.txt'));
        if (d && b.inode === d.inode) return 'blando comparte i-nodo (debió ser enlace simbólico).';
        return null;
      },
    ),
    commands: ['ln'],
  },
];

function appendPasswdUserRemover(username: string) {
  return (s: StoreType) => {
    goHome(s);
    const n = s.getNode('/etc/passwd');
    if (n) {
      const content = (n.content ?? '').split('\n').filter((l: string) => l.split(':')[0] !== username).join('\n');
      s.setNode('/etc/passwd', { ...n, content: content.endsWith('\n') || content === '' ? content : content + '\n' });
    }
    const sh = s.getNode('/etc/shadow');
    if (sh) s.setNode('/etc/shadow', { ...sh, content: (sh.content ?? '').split('\n').filter((l: string) => l.split(':')[0] !== username).join('\n') });
  };
}
