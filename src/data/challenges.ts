import type { Challenge } from '../types';
import type { StoreType } from '../store/useTerminalStore';
import {
  fileExists,
  dirExists,
  fileContains,
  fileMode,
  fileOwner,
  cwdIs,
  allOf,
} from '../utils/validators';
import { resolvePath } from '../utils';
import { PARCIAL_1_CHALLENGES } from './parcial1';
import { PARCIAL_2_CHALLENGES } from './parcial2';
import { PARCIAL_3_CHALLENGES } from './parcial3';
import { EXAMEN_FINAL_CHALLENGES } from './final';
import { AUDITORIA_CHALLENGES } from './auditoria';
import { VARIANTE_CHALLENGES } from './variantes';

const HOME = '/home/usuario';

function goHome(store: StoreType) {
  store.setCwd('/home/usuario');
}

export const challenges: Challenge[] = [
  // ============ NAVEGACIÓN ============
  {
    id: 'nav-01',
    instruction: 'Cambia al directorio /home desde cualquier ubicación usando el comando adecuado.',
    hint: 'El comando es "cd" (change directory).',
    solutionHint: 'cd /home',
    initialState: goHome,
    validationType: 'state',
    validateState: (s) => cwdIs('/home')(s),
    commands: ['cd'],
    category: 'Navegación',
    difficulty: 'fácil',
  },
  {
    id: 'nav-02',
    instruction: 'Cambia al directorio raíz del sistema de archivos.',
    hint: 'El directorio raíz se representa con "/".',
    solutionHint: 'cd /',
    initialState: goHome,
    validationType: 'state',
    validateState: (s) => cwdIs('/')(s),
    commands: ['cd'],
    category: 'Navegación',
    difficulty: 'fácil',
  },
  {
    id: 'nav-03',
    instruction: 'Sin escribir la ruta completa, vuelve a tu directorio personal /home/usuario.',
    hint: 'Usa "cd" sin argumentos o con ~.',
    solutionHint: 'cd',
    initialState: (s) => { goHome(s); s.setCwd('/tmp'); },
    validationType: 'state',
    validateState: (s) => cwdIs(HOME)(s),
    commands: ['cd'],
    category: 'Navegación',
    difficulty: 'fácil',
  },
  {
    id: 'nav-04',
    instruction: 'Estando en /home/usuario/documentos, sube al directorio padre.',
    hint: 'Usa "cd .."',
    solutionHint: 'cd ..',
    initialState: (s) => { goHome(s); s.setCwd(HOME + '/documentos'); },
    validationType: 'state',
    validateState: (s) => cwdIs(HOME)(s),
    commands: ['cd'],
    category: 'Navegación',
    difficulty: 'fácil',
  },
  {
    id: 'nav-05',
    instruction: 'Usando una ruta absoluta, muévete a /var/log.',
    hint: 'Las rutas absolutas empiezan con /',
    solutionHint: 'cd /var/log',
    initialState: goHome,
    validationType: 'state',
    validateState: (s) => cwdIs('/var/log')(s),
    commands: ['cd'],
    category: 'Navegación',
    difficulty: 'fácil',
  },

  // ============ LISTADO ============
  {
    id: 'ls-01',
    instruction: 'Muestra los archivos y carpetas del directorio donde te encuentras.',
    hint: 'El comando "ls" lista contenidos.',
    solutionHint: 'ls',
    initialState: goHome,
    validationType: 'command',
    expectedCommandRegex: /^ls(\s|$)/,
    commands: ['ls'],
    category: 'Listado',
    difficulty: 'fácil',
  },
  {
    id: 'ls-02',
    instruction: 'Lista los archivos mostrando permisos, propietario, tamaño y fecha.',
    hint: 'Usa el flag -l (formato largo).',
    solutionHint: 'ls -l',
    initialState: goHome,
    validationType: 'command',
    expectedCommandRegex: /^ls\s+-l(\s|$)/,
    commands: ['ls'],
    category: 'Listado',
    difficulty: 'fácil',
  },
  {
    id: 'ls-03',
    instruction: 'Lista todos los archivos del directorio actual, incluidos los que empiezan con punto.',
    hint: 'Usa el flag -a (all).',
    solutionHint: 'ls -a',
    initialState: goHome,
    validationType: 'command',
    expectedCommandRegex: /^ls\s+-a(\s|$)/,
    commands: ['ls'],
    category: 'Listado',
    difficulty: 'fácil',
  },
  {
    id: 'ls-04',
    instruction: 'Lista en formato largo e incluyendo archivos ocultos en /home/usuario.',
    hint: 'Combina los flags -l y -a.',
    solutionHint: 'ls -la',
    initialState: goHome,
    validationType: 'command',
    expectedCommandRegex: /^ls\s+-(la|al)(\s|$)/,
    commands: ['ls'],
    category: 'Listado',
    difficulty: 'fácil',
  },
  {
    id: 'ls-09',
    instruction: 'Lista los archivos del directorio actual mostrando su número de inodo virtual.',
    hint: 'Usa ls con el flag -i.',
    solutionHint: 'ls -i',
    initialState: goHome,
    validationType: 'command',
    expectedCommandRegex: /^ls\s+-i(\s|$)/,
    commands: ['ls'],
    category: 'Listado',
    difficulty: 'medio',
  },

  // ============ ARCHIVOS ============
  {
    id: 'file-01',
    instruction: 'Crea un archivo llamado "datos.txt" en el directorio /home/usuario.',
    hint: 'Usa el comando "touch".',
    solutionHint: 'touch datos.txt',
    initialState: (s) => { goHome(s); s.removeNode('/home/usuario/datos.txt'); },
    validationType: 'state',
    validateState: fileExists('datos.txt'),
    commands: ['touch'],
    category: 'Archivos',
    difficulty: 'fácil',
  },
  {
    id: 'file-02',
    instruction: 'Crea una carpeta llamada "practicas" dentro de /home/usuario.',
    hint: 'Usa "mkdir".',
    solutionHint: 'mkdir practicas',
    initialState: goHome,
    validationType: 'state',
    validateState: dirExists('practicas'),
    commands: ['mkdir'],
    category: 'Archivos',
    difficulty: 'fácil',
  },
  {
    id: 'file-03',
    instruction: 'Crea la estructura de directorios /home/usuario/curso/linux/ejercicios.',
    hint: 'Usa el flag -p con mkdir.',
    solutionHint: 'mkdir -p curso/linux/ejercicios',
    initialState: goHome,
    validationType: 'state',
    validateState: dirExists('curso/linux/ejercicios'),
    commands: ['mkdir'],
    category: 'Archivos',
    difficulty: 'medio',
  },
  {
    id: 'file-04',
    instruction: 'Copia el archivo "notas.txt" a "notas_backup.txt" en el mismo directorio.',
    hint: 'Usa "cp".',
    solutionHint: 'cp notas.txt notas_backup.txt',
    initialState: goHome,
    validationType: 'state',
    validateState: fileExists('notas_backup.txt'),
    commands: ['cp'],
    category: 'Archivos',
    difficulty: 'fácil',
  },
  {
    id: 'file-05',
    instruction: 'Copia "script.sh" de /home/usuario/descargas a /home/usuario/proyectos.',
    hint: 'Usa cp con la ruta de destino.',
    solutionHint: 'cp descargas/script.sh proyectos/',
    initialState: goHome,
    validationType: 'state',
    validateState: fileExists('proyectos/script.sh'),
    commands: ['cp'],
    category: 'Archivos',
    difficulty: 'fácil',
  },
  {
    id: 'file-06',
    instruction: 'Copia todo el directorio "documentos" a "documentos_backup".',
    hint: 'Usa el flag -r con cp.',
    solutionHint: 'cp -r documentos documentos_backup',
    initialState: goHome,
    validationType: 'state',
    validateState: allOf(
      dirExists('documentos_backup'),
      fileExists('documentos_backup/notas.txt'),
    ),
    commands: ['cp'],
    category: 'Archivos',
    difficulty: 'medio',
  },
  {
    id: 'file-07',
    instruction: 'Renombra "practica.txt" a "ejercicio.txt".',
    hint: 'Usa "mv" para mover o renombrar.',
    solutionHint: 'mv practica.txt ejercicio.txt',
    initialState: goHome,
    validationType: 'state',
    validateState: allOf(
      fileExists('ejercicio.txt'),
      (s) => s.getNode(resolvePath(s.cwd, 'practica.txt')) ? 'El archivo original practica.txt no debería existir.' : null,
    ),
    commands: ['mv'],
    category: 'Archivos',
    difficulty: 'fácil',
  },
  {
    id: 'file-09',
    instruction: 'Borra el archivo "practica.txt".',
    hint: 'Usa "rm".',
    solutionHint: 'rm practica.txt',
    initialState: goHome,
    validationType: 'state',
    validateState: (s) => {
      const node = s.getNode(resolvePath(s.cwd, 'practica.txt'));
      return node ? 'El archivo practica.txt todavía existe.' : null;
    },
    commands: ['rm'],
    category: 'Archivos',
    difficulty: 'fácil',
  },
  {
    id: 'file-11',
    instruction: 'Borra la carpeta "documentos" con todo su contenido.',
    hint: 'Usa rm con el flag -r.',
    solutionHint: 'rm -r documentos',
    initialState: goHome,
    validationType: 'state',
    validateState: (s) => {
      const node = s.getNode(resolvePath(s.cwd, 'documentos'));
      return node ? 'El directorio documentos todavía existe.' : null;
    },
    commands: ['rm'],
    category: 'Archivos',
    difficulty: 'medio',
  },
  {
    id: 'file-12',
    instruction: 'Borra el directorio "descargas" y todo su contenido sin confirmación.',
    hint: 'Combina -r (recursivo) y -f (force).',
    solutionHint: 'rm -rf descargas',
    initialState: goHome,
    validationType: 'state',
    validateState: (s) => {
      const node = s.getNode(resolvePath(s.cwd, 'descargas'));
      return node ? 'El directorio descargas todavía existe.' : null;
    },
    commands: ['rm'],
    category: 'Archivos',
    difficulty: 'medio',
  },

  // ============ VISUALIZACIÓN ============
  {
    id: 'view-01',
    instruction: 'Muestra el contenido completo del archivo "notas.txt" en la terminal.',
    hint: 'Usa "cat".',
    solutionHint: 'cat notas.txt',
    initialState: goHome,
    validationType: 'command',
    expectedCommandRegex: /^cat\s+/,
    commands: ['cat'],
    category: 'Visualización',
    difficulty: 'fácil',
  },
  {
    id: 'view-03',
    instruction: 'Muestra solo las primeras 5 líneas del archivo "datos.csv".',
    hint: 'Usa "head" con el flag -n.',
    solutionHint: 'head -n 5 datos.csv',
    initialState: goHome,
    validationType: 'command',
    expectedCommandRegex: /^head\s+-n\s+5/,
    commands: ['head'],
    category: 'Visualización',
    difficulty: 'fácil',
  },
  {
    id: 'view-04',
    instruction: 'Muestra las últimas 3 líneas del archivo "datos.csv".',
    hint: 'Usa "tail" con el flag -n.',
    solutionHint: 'tail -n 3 datos.csv',
    initialState: goHome,
    validationType: 'command',
    expectedCommandRegex: /^tail\s+-n\s+3/,
    commands: ['tail'],
    category: 'Visualización',
    difficulty: 'fácil',
  },
  {
    id: 'view-06',
    instruction: 'Muestra el contenido de "script.sh" con números de línea al inicio.',
    hint: 'Usa "cat -n".',
    solutionHint: 'cat -n script.sh',
    initialState: goHome,
    validationType: 'command',
    expectedCommandRegex: /^cat\s+-n\s+/,
    commands: ['cat'],
    category: 'Visualización',
    difficulty: 'fácil',
  },
  {
    id: 'view-07',
    instruction: 'Visualiza el archivo /var/log/syslog usando el paginador more.',
    hint: 'Usa "more" seguido de la ruta.',
    solutionHint: 'more /var/log/syslog',
    initialState: goHome,
    validationType: 'command',
    expectedCommandRegex: /^more\s+/,
    commands: ['more'],
    category: 'Visualización',
    difficulty: 'fácil',
  },

  // ============ BÚSQUEDA ============
  {
    id: 'search-01',
    instruction: 'Busca todas las líneas que contengan "error" en /var/log/syslog.',
    hint: 'Usa "grep".',
    solutionHint: 'grep "error" /var/log/syslog',
    initialState: goHome,
    validationType: 'command',
    expectedCommandRegex: /^grep.*error/,
    commands: ['grep'],
    category: 'Búsqueda',
    difficulty: 'fácil',
  },
  {
    id: 'search-02',
    instruction: 'Busca la palabra "linux" en /var/log/dmesg sin distinguir mayúsculas.',
    hint: 'Usa el flag -i (ignore case).',
    solutionHint: 'grep -i "linux" /var/log/dmesg',
    initialState: goHome,
    validationType: 'command',
    expectedCommandRegex: /grep\s+-i/,
    commands: ['grep'],
    category: 'Búsqueda',
    difficulty: 'fácil',
  },
  {
    id: 'search-03',
    instruction: 'Cuenta cuántas líneas contienen "Accepted" en /var/log/auth.log.',
    hint: 'Usa el flag -c (count).',
    solutionHint: 'grep -c "Accepted" /var/log/auth.log',
    initialState: goHome,
    validationType: 'command',
    expectedCommandRegex: /grep\s+-c/,
    commands: ['grep'],
    category: 'Búsqueda',
    difficulty: 'medio',
  },
  {
    id: 'search-05',
    instruction: 'Busca la palabra "Hola" en todos los archivos dentro de /home/usuario recursivamente.',
    hint: 'Usa el flag -r (recursive) con grep.',
    solutionHint: 'grep -r "Hola" /home/usuario',
    initialState: goHome,
    validationType: 'command',
    expectedCommandRegex: /grep\s+-r/,
    commands: ['grep'],
    category: 'Búsqueda',
    difficulty: 'medio',
  },
  {
    id: 'search-06',
    instruction: 'Encuentra todos los archivos con extensión .txt en /home/usuario.',
    hint: 'Usa "find" con el flag -name.',
    solutionHint: 'find /home/usuario -name "*.txt"',
    initialState: goHome,
    validationType: 'command',
    expectedCommandRegex: /^find\s+.*-name/,
    commands: ['find'],
    category: 'Búsqueda',
    difficulty: 'medio',
  },

  // ============ REDIRECCIÓN Y PIPES ============
  {
    id: 'pipe-01',
    instruction: 'Guarda la salida de "ls -la" en un archivo llamado "listado.txt".',
    hint: 'Usa el operador > para redirigir.',
    solutionHint: 'ls -la > listado.txt',
    initialState: goHome,
    validationType: 'state',
    validateState: fileExists('listado.txt'),
    commands: ['ls'],
    category: 'Redirección',
    difficulty: 'fácil',
  },
  {
    id: 'pipe-03',
    instruction: 'Lista archivos en /home/usuario y filtra solo los que contengan "datos".',
    hint: 'Usa | para pasar la salida de ls a grep.',
    solutionHint: 'ls /home/usuario | grep datos',
    initialState: goHome,
    validationType: 'command',
    expectedCommandRegex: /\|/,
    commands: ['ls', 'grep'],
    category: 'Redirección',
    difficulty: 'medio',
  },
  {
    id: 'pipe-04',
    instruction: 'Cuenta cuántos archivos hay en /var/log usando pipes.',
    hint: 'ls /var/log | wc -l',
    solutionHint: 'ls /var/log | wc -l',
    initialState: goHome,
    validationType: 'command',
    expectedCommandRegex: /ls.*\|.*wc/,
    commands: ['ls', 'wc'],
    category: 'Redirección',
    difficulty: 'medio',
  },
  {
    id: 'pipe-08',
    instruction: 'Muestra el contenido de datos.csv ordenado alfabéticamente usando pipe.',
    hint: 'cat datos.csv | sort',
    solutionHint: 'cat datos.csv | sort',
    initialState: goHome,
    validationType: 'command',
    expectedCommandRegex: /\|.*sort/,
    commands: ['cat', 'sort'],
    category: 'Redirección',
    difficulty: 'medio',
  },
  {
    id: 'pipe-10',
    instruction: 'Lista archivos de /home/usuario filtrando con grep y guarda el resultado en "filtrados.txt".',
    hint: 'Usa > para redirigir la salida del pipe.',
    solutionHint: 'ls /home/usuario | grep txt > filtrados.txt',
    initialState: goHome,
    validationType: 'both',
    expectedCommandRegex: /\|.*>.*filtrados\.txt/,
    validateState: fileExists('filtrados.txt'),
    commands: ['ls', 'grep'],
    category: 'Redirección',
    difficulty: 'difícil',
  },
  {
    id: 'pipe-12',
    instruction: 'Crea un archivo "lista.txt" en /home/usuario usando cat con redirección de salida.',
    hint: 'cat > lista.txt y luego Ctrl+D para finalizar.',
    solutionHint: 'cat > lista.txt',
    initialState: goHome,
    validationType: 'state',
    validateState: fileExists('lista.txt'),
    commands: ['cat'],
    category: 'Redirección',
    difficulty: 'medio',
  },
  {
    id: 'pipe-13',
    instruction: 'Muestra solo las primeras 2 líneas del archivo datos.csv usando un pipe desde cat.',
    hint: 'cat datos.csv | head -n 2',
    solutionHint: 'cat datos.csv | head -n 2',
    initialState: goHome,
    validationType: 'command',
    expectedCommandRegex: /\|.*head/,
    commands: ['cat', 'head'],
    category: 'Redirección',
    difficulty: 'medio',
  },
  {
    id: 'pipe-15',
    instruction: 'Muestra solo la segunda columna (edad) de datos.csv usando pipe con cut.',
    hint: 'cat datos.csv | cut -d"," -f2',
    solutionHint: 'cat datos.csv | cut -d"," -f2',
    initialState: goHome,
    validationType: 'command',
    expectedCommandRegex: /\|.*cut/,
    commands: ['cat', 'cut'],
    category: 'Redirección',
    difficulty: 'difícil',
  },

  // ============ PERMISOS ============
  {
    id: 'perm-01',
    instruction: 'Agrega permiso de ejecución al archivo "script.sh" en descargas.',
    hint: 'Usa "chmod" con +x.',
    solutionHint: 'chmod +x descargas/script.sh',
    initialState: (s) => { goHome(s); s.setNode(resolvePath(s.cwd, 'descargas/script.sh'), { ...s.getNode(resolvePath(s.cwd, 'descargas/script.sh')), permissions: { owner: 'usuario', group: 'usuarios', mode: 'rw-r--r--' } }); },
    validationType: 'state',
    validateState: (s) => {
      const resolved = resolvePath(s.cwd, 'descargas/script.sh');
      const node = s.getNode(resolved);
      if (!node) return 'El archivo descargas/script.sh no existe.';
      if (node.permissions.mode[2] !== 'x' && node.permissions.mode[5] !== 'x' && node.permissions.mode[8] !== 'x') {
        return 'El archivo no tiene permiso de ejecución.';
      }
      return null;
    },
    commands: ['chmod'],
    category: 'Permisos',
    difficulty: 'medio',
  },
  {
    id: 'perm-02',
    instruction: 'Cambia los permisos de "script.sh" a 644 (rw-r--r--).',
    hint: 'Usa chmod con 644.',
    solutionHint: 'chmod 644 descargas/script.sh',
    initialState: (s) => { goHome(s); s.setNode(resolvePath(s.cwd, 'descargas/script.sh'), { ...s.getNode(resolvePath(s.cwd, 'descargas/script.sh')), permissions: { owner: 'usuario', group: 'usuarios', mode: 'rwxr-xr-x' } }); },
    validationType: 'state',
    validateState: fileMode('descargas/script.sh', 'rw-r--r--'),
    commands: ['chmod'],
    category: 'Permisos',
    difficulty: 'medio',
  },
  {
    id: 'perm-05',
    instruction: 'Saca el permiso de escritura al grupo del archivo "notas.txt".',
    hint: 'Usa chmod con g-w.',
    solutionHint: 'chmod g-w notas.txt',
    initialState: (s) => { goHome(s); s.setNode(resolvePath(s.cwd, 'notas.txt'), { ...s.getNode(resolvePath(s.cwd, 'notas.txt')), permissions: { owner: 'usuario', group: 'usuarios', mode: 'rwxrw-r-x' } }); },
    validationType: 'state',
    validateState: (s) => {
      const resolved = resolvePath(s.cwd, 'notas.txt');
      const node = s.getNode(resolved);
      if (!node) return 'El archivo notas.txt no existe.';
      if (node.permissions.mode[4] !== '-') return 'El grupo todavía tiene permiso de escritura.';
      return null;
    },
    commands: ['chmod'],
    category: 'Permisos',
    difficulty: 'medio',
  },
  {
    id: 'perm-06',
    instruction: 'Cambia los permisos de "script.sh" a 755 (rwxr-xr-x).',
    hint: 'Usa chmod 755.',
    solutionHint: 'chmod 755 descargas/script.sh',
    initialState: (s) => { goHome(s); s.setNode(resolvePath(s.cwd, 'descargas/script.sh'), { ...s.getNode(resolvePath(s.cwd, 'descargas/script.sh')), permissions: { owner: 'usuario', group: 'usuarios', mode: 'rw-r--r--' } }); },
    validationType: 'state',
    validateState: fileMode('descargas/script.sh', 'rwxr-xr-x'),
    commands: ['chmod'],
    category: 'Permisos',
    difficulty: 'medio',
  },
  {
    id: 'perm-04',
    instruction: 'Cambia el propietario de "script.sh" a root.',
    hint: 'Usa "chown".',
    solutionHint: 'chown root descargas/script.sh',
    initialState: goHome,
    validationType: 'state',
    validateState: fileOwner('descargas/script.sh', 'root'),
    commands: ['chown'],
    category: 'Permisos',
    difficulty: 'difícil',
  },

  // ============ COMODINES ============
  {
    id: 'wild-01',
    instruction: 'Lista todos los archivos .txt en /home/usuario usando un comodín.',
    hint: 'Usa ls *.txt',
    solutionHint: 'ls *.txt',
    initialState: goHome,
    validationType: 'command',
    expectedCommandRegex: /\*/,
    commands: ['ls'],
    category: 'Comodines',
    difficulty: 'fácil',
  },
  {
    id: 'wild-03',
    instruction: 'Copia todos los archivos .md de /home/usuario a /home/usuario/documentos.',
    hint: 'Usa cp con *.md.',
    solutionHint: 'cp *.md documentos/',
    initialState: (s: StoreType) => {
      goHome(s);
      if (!s.getNode('/home/usuario/README.md')) s.createFile('/home/usuario/README.md', '# Proyecto\nDocumento principal del proyecto.\n');
      if (!s.getNode('/home/usuario/apuntes.md')) s.createFile('/home/usuario/apuntes.md', '# Apuntes\nNotas de la materia.\n');
      if (!s.getNode('/home/usuario/documentos')) s.createDir('/home/usuario/documentos');
    },
    validationType: 'state',
    validateState: fileExists('documentos/README.md'),
    commands: ['cp'],
    category: 'Comodines',
    difficulty: 'medio',
  },

  // ============ AVANZADOS ============
  {
    id: 'adv-01',
    instruction: 'Muestra la ruta completa del directorio en el que te encuentras.',
    hint: 'Usa "pwd".',
    solutionHint: 'pwd',
    initialState: goHome,
    validationType: 'command',
    expectedCommandRegex: /^pwd$/,
    commands: ['pwd'],
    category: 'Avanzados',
    difficulty: 'fácil',
  },
  {
    id: 'adv-02',
    instruction: 'Crea un archivo "saludo.txt" que contenga el texto "Hola mundo" usando un solo comando.',
    hint: 'Usa echo con redirección >.',
    solutionHint: 'echo "Hola mundo" > saludo.txt',
    initialState: goHome,
    validationType: 'state',
    validateState: fileContains('saludo.txt', 'Hola mundo'),
    commands: ['echo'],
    category: 'Avanzados',
    difficulty: 'fácil',
  },
  {
    id: 'adv-04',
    instruction: 'Muestra cuántas líneas, palabras y caracteres tiene el archivo "datos.csv".',
    hint: 'Usa "wc".',
    solutionHint: 'wc datos.csv',
    initialState: goHome,
    validationType: 'command',
    expectedCommandRegex: /^wc\s/,
    commands: ['wc'],
    category: 'Avanzados',
    difficulty: 'fácil',
  },
  {
    id: 'adv-05',
    instruction: 'Muestra el nombre del usuario con el que estás logueado.',
    hint: 'Usa "whoami".',
    solutionHint: 'whoami',
    initialState: goHome,
    validationType: 'command',
    expectedCommandRegex: /^whoami$/,
    commands: ['whoami'],
    category: 'Avanzados',
    difficulty: 'fácil',
  },
  {
    id: 'adv-07',
    instruction: 'Une el contenido de "notas.txt" y "datos.txt" en un nuevo archivo "combinado.txt".',
    hint: 'Usa cat archivo1 archivo2 > archivo3.',
    solutionHint: 'cat notas.txt datos.txt > combinado.txt',
    initialState: goHome,
    validationType: 'state',
    validateState: fileExists('combinado.txt'),
    commands: ['cat'],
    category: 'Avanzados',
    difficulty: 'medio',
  },
  {
    id: 'adv-08',
    instruction: 'Muestra solo la primera columna (nombre) del archivo "datos.csv".',
    hint: 'Usa "cut" con -d (delimitador) y -f (field).',
    solutionHint: 'cut -d"," -f1 datos.csv',
    initialState: goHome,
    validationType: 'command',
    expectedCommandRegex: /^cut\s/,
    commands: ['cut'],
    category: 'Avanzados',
    difficulty: 'difícil',
  },
  {
    id: 'adv-09',
    instruction: 'Muestra la estructura de directorios de /home/usuario en forma de árbol.',
    hint: 'Usa "ls -R".',
    solutionHint: 'ls -R /home/usuario',
    initialState: goHome,
    validationType: 'command',
    expectedCommandRegex: /ls\s+-R/,
    commands: ['ls'],
    category: 'Avanzados',
    difficulty: 'medio',
  },
  {
    id: 'adv-10',
    instruction: 'Muestra la ruta absoluta del binario que ejecuta el comando "ls".',
    hint: 'Usa "which".',
    solutionHint: 'which ls',
    initialState: goHome,
    validationType: 'command',
    expectedCommandRegex: /^which(\s|$)/,
    commands: ['which'],
    category: 'Avanzados',
    difficulty: 'fácil',
  },

  // ============ SHELL SCRIPTING ============
  {
    id: 'shell-menu1',
    instruction: `Desarrolle un script cuyo nombre sea Apellido-Menu1 (Ej. Funes-Menu1) que muestre el siguiente menú:

MENU 1
A. Cambiar el propietario de un archivo
B. Mostrar los nombres de grupos
C. Listar impresoras conectadas
S- Salir

Consideraciones:
Opción A- Se debe solicitar el ingreso por teclado del archivo y del nuevo propietario. Verificar que el archivo ingresado exista y sea regular. Al finalizar mostrar los cambios realizados.
Opción B – Mostrar los últimos 10 grupos creados en el sistema.
Opción C- Listar las impresoras conectadas al sistema.
Opción S- Deberá salir del menú.
Luego de cada opción se debe limpiar la pantalla y regresar al menú.`,
    hint: 'Usá: clear, while true, case, read, test -e/-f, chown, tail, lpstat. Ejecutalo con: bash script.sh',
    solutionHint: `#!/bin/bash
clear
while true
do
echo "----- Menú de Opciones -----"
echo "1) Cambiar el propietario de un archivo."
echo "2) Mostrar los nombres de grupos"
echo "3) Listar impresoras conectadas"
echo "0) Salir."
echo -n "Ingrese una opción: "
read opcion
case $opcion in
1)
echo -n "Ingrese la ruta archivo/directorio: "
read archivo
echo -n "Ingrese el nombre del nuevo propietario: "
read nomPro
if test -e $archivo && test -f $archivo
then
chown $nomPro $archivo
echo "Se ha realizado el cambio correctamente"
read e
echo "Información de los cambios realizados"
ls -l $archivo
else
echo "No se ha podido realizar la operación solicitada."
fi
read a
clear
;;
2)
echo "Informe de los últimos 10 nombres de grupos en el sistema"
tail -10 /etc/passwd
read a
clear
;;
3)
echo "Lista de las impresoras conectadas: "
lpstat -p
read a
clear
;;
0)
echo "Gracias por utilizar nuestro programa !!!"
break
;;
*)
echo "Opción incorrecta ..."
clear
;;
esac
done`,
    expectedOutput: `$ bash Funes-Menu1.sh

----- Menú de Opciones -----
1) Cambiar el propietario de un archivo.
2) Mostrar los nombres de grupos
3) Listar impresoras conectadas
0) Salir.
Ingrese una opción: 1
Ingrese la ruta archivo/directorio: notas.txt
Ingrese el nombre del nuevo propietario: root
Se ha realizado el cambio correctamente

Información de los cambios realizados
-rw-r--r-- 1 root usuarios  128 jul 22 10:00 notas.txt

----- Menú de Opciones -----
Ingrese una opción: 2
Informe de los últimos 10 nombres de grupos en el sistema
usuario:x:1000:1000:Usuario,,,:/home/usuario:/bin/bash
(últimas 10 líneas de /etc/passwd)

----- Menú de Opciones -----
Ingrese una opción: 3
Lista de las impresoras conectadas:
HP_LaserJet_Pro_M404 -idle -accepting-jobs
Epson_L3150 -idle -accepting-jobs
Xerox_WorkCentre -processing -accepting-jobs

----- Menú de Opciones -----
Ingrese una opción: 0
Gracias por utilizar nuestro programa !!!`,
    initialState: goHome,
    validationType: 'text',
    expectedCommandRegex: /while\s+true.*case|test\s+-e|test\s+-f|chown|lpstat|tail\s+-10|clear/i,
    commands: ['chown', 'tail', 'lpstat', 'ls', 'clear'],
    category: 'FINALES - Shell Scripting',
    difficulty: 'difícil',
  },

  // ============ PARCIAL 1: File System, Enlaces, Permisos y Filtros ============
  ...PARCIAL_1_CHALLENGES,
  ...PARCIAL_2_CHALLENGES,
  ...PARCIAL_3_CHALLENGES,
  ...EXAMEN_FINAL_CHALLENGES,
  ...AUDITORIA_CHALLENGES,
  ...VARIANTE_CHALLENGES,
];
