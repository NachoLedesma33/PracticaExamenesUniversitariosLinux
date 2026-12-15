import type { CommandHandler } from '../../types';

interface ManPage {
  name: string;
  section: string;
  synopsis: string;
  description: string;
  options: { flag: string; desc: string }[];
  examples: string[];
  seeAlso?: string[];
}

const manPages: Record<string, ManPage> = {
  ls: {
    name: 'ls', section: '1', synopsis: 'ls [OPCIONES]... [ARCHIVO]...',
    description: 'Muestra un listado de los archivos y directorios. Si no se especifica ARCHIVO, lista el directorio actual.',
    options: [
      { flag: '-l', desc: 'Formato largo (permisos, dueño, grupo, tamaño, fecha)' },
      { flag: '-a', desc: 'Muestra todos los archivos, incluidos los ocultos (que comienzan con .)' },
      { flag: '-la', desc: 'Combina -l y -a' },
      { flag: '-R', desc: 'Lista recursivamente subdirectorios' },
      { flag: '-i', desc: 'Muestra el número de i-nodo de cada archivo' },
      { flag: '-t', desc: 'Ordena por fecha de modificación (más reciente primero)' },
      { flag: '-S', desc: 'Ordena por tamaño (mayor primero)' },
      { flag: '-r', desc: 'Invierte el orden' },
      { flag: '-d', desc: 'Muestra el directorio mismo, no su contenido (ls -ld DIR)' },
      { flag: '-p / -F', desc: 'Agrega / a los directorios (y * a ejecutables con -F)' },
    ],
    examples: ['ls -l', 'ls -la /home', 'ls -i', 'ls -R /etc', 'ls -ld /home/usuario', 'ls -p'],
  },
  cd: {
    name: 'cd', section: '1', synopsis: 'cd [DIRECTORIO]',
    description: 'Cambia el directorio actual de trabajo a DIRECTORIO. Sin argumentos, cambia al home directory.',
    options: [
      { flag: '..', desc: 'Directorio padre' },
      { flag: '~', desc: 'Home directory del usuario' },
      { flag: '-', desc: 'Directorio anterior' },
    ],
    examples: ['cd /etc', 'cd ..', 'cd ~', 'cd /home/usuario'],
  },
  pwd: {
    name: 'pwd', section: '1', synopsis: 'pwd',
    description: 'Muestra la trayectoria absoluta del directorio actual de trabajo.',
    options: [],
    examples: ['pwd'],
  },
  mkdir: {
    name: 'mkdir', section: '1', synopsis: 'mkdir [OPCIONES] DIRECTORIO...',
    description: 'Crea uno o más directorios.',
    options: [
      { flag: '-p', desc: 'Crea directorios padres intermedios si no existen' },
    ],
    examples: ['mkdir nuevodir', 'mkdir -p a/b/c'],
  },
  touch: {
    name: 'touch', section: '1', synopsis: 'touch ARCHIVO...',
    description: 'Crea un archivo vacío o actualiza la fecha de modificación si ya existe.',
    options: [],
    examples: ['touch archivo.txt', 'touch a.txt b.txt c.txt'],
  },
  cat: {
    name: 'cat', section: '1', synopsis: 'cat [OPCIONES] [ARCHIVO]...',
    description: 'Concatena archivos y muestra el resultado en la salida estándar. Si se usa con > permite crear archivos en modo captura (Ctrl+D para finalizar).',
    options: [
      { flag: '-n', desc: 'Numera las líneas' },
    ],
    examples: ['cat archivo.txt', 'cat -n archivo.txt', 'cat > nuevo.txt'],
  },
  cp: {
    name: 'cp', section: '1', synopsis: 'cp [OPCIONES] ORIGEN DESTINO',
    description: 'Copia archivos y directorios.',
    options: [
      { flag: '-r', desc: 'Copia recursivamente directorios' },
      { flag: '-R', desc: 'Ídem -r' },
      { flag: '-i', desc: 'Pide confirmación antes de sobrescribir el destino' },
    ],
    examples: ['cp a.txt b.txt', 'cp -r dir1 dir2', 'cp /etc/passwd .', 'cp *.txt documentos/'],
  },
  mv: {
    name: 'mv', section: '1', synopsis: 'mv [OPCIONES] ORIGEN DESTINO',
    description: 'Mueve o renombra archivos y directorios.',
    options: [
      { flag: '-i', desc: 'Pide confirmación antes de sobrescribir el destino' },
      { flag: '-f', desc: 'Fuerza sin preguntar' },
    ],
    examples: ['mv a.txt b.txt', 'mv archivo /tmp/'],
  },
  rm: {
    name: 'rm', section: '1', synopsis: 'rm [OPCIONES] ARCHIVO...',
    description: 'Elimina archivos o directorios.',
    options: [
      { flag: '-r', desc: 'Elimina recursivamente directorios y su contenido' },
      { flag: '-f', desc: 'Fuerza la eliminación sin preguntar' },
      { flag: '-d', desc: 'Elimina directorios vacíos' },
      { flag: '-i', desc: 'Pide confirmación antes de borrar (responder s/n en la terminal)' },
    ],
    examples: ['rm archivo.txt', 'rm -r directorio/', 'rm -rf dir/', 'rm -i viejo.txt'],
  },
  echo: {
    name: 'echo', section: '1', synopsis: 'echo [CADENA]...',
    description: 'Muestra una línea de texto en la salida estándar.',
    options: [],
    examples: ['echo "Hola Mundo"', 'echo $HOME', 'echo hola > archivo'],
  },
  test: {
    name: 'test', section: '1', synopsis: 'test EXPRESIÓN',
    description: 'Evalúa EXPRESIÓN y devuelve 0 (verdadero) o 1 (falso), sin imprimir nada. Base de los if/while de shell (con [ ] o [[ ]]).',
    options: [
      { flag: '-e / -a ARCHIVO', desc: 'Existe' },
      { flag: '-f / -d / -b / -c / -p / -S ARCHIVO', desc: 'Archivo regular / directorio / bloque / carácter / FIFO / socket' },
      { flag: '-s / -r / -w / -x ARCHIVO', desc: 'Tamaño > 0 / legible / escribible / ejecutable' },
      { flag: '-L / -h ARCHIVO', desc: 'Es un enlace simbólico' },
      { flag: '-k ARCHIVO', desc: 'Tiene sticky bit (/tmp)' },
      { flag: '-N ARCHIVO', desc: 'Existe y fue modificado desde la última lectura' },
      { flag: '-O / -G ARCHIVO', desc: 'Propietario / grupo propietario es el usuario actual' },
      { flag: '-t N', desc: 'El descriptor N (0, 1 o 2) es una terminal' },
      { flag: '-z / -n CADENA', desc: 'Longitud cero / no cero' },
      { flag: '-v / -R VARIABLE', desc: 'La variable está definida (en [[ ]] también -o OPCIÓN)' },
      { flag: 'CAD1 = CAD2, !=, <, >', desc: 'Comparación de cadenas' },
      { flag: '-eq -ne -lt -le -gt -ge', desc: 'Comparación de enteros' },
      { flag: 'ARCH1 -nt/-ot/-ef ARCH2', desc: 'Más nuevo / más viejo / mismo i-nodo (hardlink)' },
      { flag: '! EXPRESIÓN', desc: 'Negación' },
      { flag: 'EXP1 -a EXP2 / -o EXP2', desc: 'Y (&&) / O (||): -a liga más fuerte que -o; ( ) agrupa' },
    ],
    examples: ['test -f archivo.txt', 'test "$x" -gt 3', 'test -z "$var" && echo vacia'],
    seeAlso: ['['],
  },
  '[': {
    name: '[', section: '1', synopsis: '[ EXPRESIÓN ]',
    description: 'Equivalente a test, pero exige el ] final como argumento separado. Los operadores (> < = -f...) se interpretan como parte de la expresión: escapalos o entrecomillalos si hace falta.',
    options: [],
    examples: ['[ -d /tmp ]', '[ "$op" = "a" ]', '[ ! -e archivo ]'],
    seeAlso: ['test'],
  },
  sleep: {
    name: 'sleep', section: '1', synopsis: 'sleep SEGUNDOS',
    description: 'Pausa la ejecución la cantidad de segundos indicada (acepta sufijos s, m, h, d). En los scripts se usa mucho junto con & para lanzar tareas en segundo plano.',
    options: [],
    examples: ['sleep 5', 'sleep 30 &', 'sleep 1m'],
    seeAlso: ['jobs', 'bg', 'fg'],
  },
  realpath: {
    name: 'realpath', section: '1', synopsis: 'realpath [OPCIONES] RUTA...',
    description: 'Imprime la ruta absoluta canónica de cada archivo: resuelve . y .. y sigue los enlaces simbólicos hasta el destino final. Falla si el archivo no existe (salvo con -m).',
    options: [
      { flag: '-m', desc: 'No exige que la ruta (o sus componentes) existan' },
    ],
    examples: ['realpath notas.txt', 'realpath ../datos', 'realpath -m /tmp/nuevo/viejo'],
    seeAlso: ['pwd', 'readlink'],
  },
  printf: {
    name: 'printf', section: '1', synopsis: 'printf FORMATO [ARGUMENTOS...]',
    description: 'Imprime el FORMATO con escapes (\\n, \\t) y directivas %s %d %c %f %% con ancho/precisión (ej. %05d, %-10s). Si sobran argumentos, el formato se reutiliza.',
    options: [
      { flag: '%s / %b', desc: 'Cadena / cadena con escapes interpretados' },
      { flag: '%d %i %u %x %o', desc: 'Enteros decimal, sin signo, hexadecimal, octal' },
      { flag: '%c', desc: 'Primer carácter del argumento' },
      { flag: '%f %e %g', desc: 'Punto flotante' },
    ],
    examples: ['printf "Hola %s\\n" mundo', 'printf "%05d" 42', 'printf "[%s]=%d\\n" clave 7'],
    seeAlso: ['echo'],
  },
  grep: {
    name: 'grep', section: '1', synopsis: 'grep [OPCIONES] PATRÓN [ARCHIVO]...',
    description: 'Busca patrones en archivos o en la entrada estándar. Muestra las líneas que coinciden.',
    options: [
      { flag: '-i', desc: 'Ignora mayúsculas/minúsculas' },
      { flag: '-c', desc: 'Cuenta las coincidencias en lugar de mostrarlas' },
      { flag: '-v', desc: 'Muestra las líneas que NO coinciden' },
      { flag: '-r', desc: 'Busca recursivamente en directorios' },
      { flag: '-n', desc: 'Antepone el número de línea a cada coincidencia' },
      { flag: '-E', desc: 'Expresiones regulares extendidas: (a|b), +, *, ? sin escapar' },
      { flag: '-q', desc: 'Modo silencioso: no imprime nada, solo fija el código de salida (0 si encuentra)' },
      { flag: '-F', desc: 'Patrón de texto fijo (sin interpretar regex)' },
      { flag: '-f ARCHIVO', desc: 'Lee los patrones desde ARCHIVO (uno por línea)' },
      { flag: '-l', desc: 'Muestra solo los nombres de archivo con coincidencias' },
      { flag: '^ $ [0-9]', desc: 'Anclajes y rangos: ^inicio, fin$, [a-z], [0-9]' },
    ],
    examples: ['grep "root" /etc/passwd', 'grep -i "error" log.txt', 'ls -l | grep "^-"', 'grep -n -i linux /var/log/syslog', "grep -q '^root:' /etc/passwd && echo OK"],
  },
  head: {
    name: 'head', section: '1', synopsis: 'head [OPCIONES] [ARCHIVO]...',
    description: 'Muestra las primeras líneas de un archivo (por defecto 10).',
    options: [
      { flag: '-n N', desc: 'Muestra las primeras N líneas' },
    ],
    examples: ['head archivo.txt', 'head -5 archivo.txt', 'head -20 /etc/passwd'],
  },
  tail: {
    name: 'tail', section: '1', synopsis: 'tail [OPCIONES] [ARCHIVO]...',
    description: 'Muestra las últimas líneas de un archivo (por defecto 10).',
    options: [
      { flag: '-n N', desc: 'Muestra las últimas N líneas' },
      { flag: '-n +N', desc: 'Muestra desde la línea N hasta el final (saltea el encabezado con +2)' },
    ],
    examples: ['tail archivo.txt', 'tail -20 /etc/passwd', 'tail -n +2 /var/log/syslog | tail -n 3'],
  },
  wc: {
    name: 'wc', section: '1', synopsis: 'wc [OPCIONES] [ARCHIVO]...',
    description: 'Cuenta líneas, palabras y caracteres de un archivo.',
    options: [
      { flag: '-l', desc: 'Solo cuenta líneas' },
      { flag: '-w', desc: 'Solo cuenta palabras' },
      { flag: '-c', desc: 'Solo cuenta caracteres' },
    ],
    examples: ['wc archivo.txt', 'wc -l archivo.txt', 'ls | wc -l'],
  },
  sort: {
    name: 'sort', section: '1', synopsis: 'sort [OPCIONES] [ARCHIVO]...',
    description: 'Ordena las líneas de un archivo o de la entrada estándar.',
    options: [
      { flag: '-r', desc: 'Orden inverso' },
      { flag: '-k N', desc: 'Ordena por el campo N' },
      { flag: '-k Nn', desc: 'Ordena numéricamente por el campo N' },
      { flag: '-n', desc: 'Orden numérico (útil con uniq -c: sort -nr)' },
      { flag: '-t SEP', desc: 'Usa SEP como separador de campos (ej: -t:)' },
      { flag: '-f', desc: 'Ignora mayúsculas/minúsculas al comparar' },
      { flag: '-u', desc: 'Elimina líneas duplicadas' },
      { flag: '-o ARCHIVO', desc: 'Escribe el resultado en ARCHIVO en lugar de la salida estándar' },
    ],
    examples: ['sort archivo.txt', 'sort -r archivo.txt', 'sort -k2n datos.txt', 'du | sort -k1nr', 'sort -t: -k3 -n /etc/passwd | tail -n 3'],
  },
  uniq: {
    name: 'uniq', section: '1', synopsis: 'uniq [OPCIONES] [ARCHIVO]',
    description: 'Elimina líneas repetidas adyacentes. Normalmente se usa después de sort.',
    options: [
      { flag: '-c', desc: 'Antepone la cantidad de repeticiones de cada línea' },
      { flag: '-d', desc: 'Muestra solo las líneas repetidas' },
      { flag: '-u', desc: 'Muestra solo las líneas únicas' },
    ],
    examples: ['sort archivo.txt | uniq', 'ps -ef | tail -n +2 | cut -c1-8 | sort | uniq -c | sort -nr | head -n 5'],
  },
  cut: {
    name: 'cut', section: '1', synopsis: 'cut [OPCIONES] [ARCHIVO]...',
    description: 'Extrae secciones de cada línea de un archivo.',
    options: [
      { flag: '-d DELIM', desc: 'Usa DELIM como separador de campos' },
      { flag: '-f N[,M]', desc: 'Selecciona los campos N, M, etc.' },
      { flag: '-c LISTA', desc: 'Selecciona caracteres (ej: -c1-8, -c1,3-5)' },
      { flag: '-b LISTA', desc: 'Selecciona bytes (en este simulador equivale a -c)' },
    ],
    examples: ['cut -d: -f1 /etc/passwd', 'cut -d: -f1,3 /etc/passwd', 'cut -c1-8'],
  },
  chmod: {
    name: 'chmod', section: '1', synopsis: 'chmod [OPCIONES] MODO ARCHIVO...',
    description: 'Cambia los permisos de un archivo o directorio. El modo puede ser numérico (755) o simbólico (u+x).',
    options: [
      { flag: 'u+x', desc: 'Agrega permiso de ejecución al dueño' },
      { flag: 'g+w', desc: 'Agrega permiso de escritura al grupo' },
      { flag: 'o-r', desc: 'Quita permiso de lectura a otros' },
      { flag: 'a+r', desc: 'Agrega permiso de lectura a todos' },
    ],
    examples: ['chmod 755 archivo', 'chmod u+x script.sh', 'chmod g+w archivo'],
  },
  find: {
    name: 'find', section: '1', synopsis: 'find [RUTA]... [EXPRESIÓN]',
    description: 'Busca archivos en la jerarquía de directorios. Soporta filtros por nombre, tipo, permisos, tamaño, etc.',
    options: [
      { flag: '-name PATRON', desc: 'Busca por nombre (comodines entre comillas: "*.txt")' },
      { flag: '-iname PATRON', desc: 'Igual que -name, sin distinguir mayúsculas' },
      { flag: '-type TIPO', desc: 'Filtra por tipo: f regular, d directorio, b bloque, c carácter, l enlace, p FIFO, s socket' },
      { flag: '-perm MODO', desc: 'Filtra por permisos' },
      { flag: '-size N[c|k|M]', desc: 'Filtra por tamaño (ej: -size +1k)' },
      { flag: '-exec COMANDO \\;', desc: 'Ejecuta un comando por cada resultado ({} = ruta encontrada)' },
      { flag: '-user USUARIO / -group GRUPO', desc: 'Filtra por dueño o grupo' },
      { flag: '-inum N', desc: 'Filtra por número de i-nodo' },
      { flag: '-mtime -N / -atime/-ctime', desc: 'Filtra por antigüedad en días (modificado, accedido, cambio de estado)' },
      { flag: '-newer ARCHIVO', desc: 'Más nuevo que ARCHIVO' },
      { flag: '-maxdepth/-mindepth N', desc: 'Limita la profundidad de búsqueda' },
      { flag: '-empty', desc: 'Archivos regulares vacíos o directorios sin entradas' },
      { flag: '-o', desc: 'Operador OR: segunda condición (ej: -type p -o -type s)' },
      { flag: '-delete', desc: 'Elimina cada resultado encontrado (de adentro hacia afuera; los directorios solo si quedan vacíos) y no los lista' },
      { flag: '-print', desc: 'Imprime cada resultado (con -delete, permite ver qué se borró)' },
    ],
    examples: ['find . -name "*.txt"', 'find / -type f -perm 755', 'find . -exec ls -l {} \\;', 'find /dev -type c -name "tty*"', 'find /tmp -type p -o -type s', 'find /home -maxdepth 2 -type f -mtime -7', 'find . -name "*.tmp" -delete'],
    seeAlso: ['ls', 'sed', 'xargs'],
  },
  sed: {
    name: 'sed', section: '1', synopsis: 'sed [OPCIONES] SCRIPT [ARCHIVO]...',
    description: 'Editor de flujo línea a línea: lee el script y aplica sus comandos (sustituir, eliminar, imprimir...) a cada línea de la entrada o de los archivos. Sin archivo lee de stdin (útil en pipelines).',
    options: [
      { flag: '-i[.SUF]', desc: 'Edita el archivo en el lugar en vez de imprimir; con sufijo (ej: -i.bak) deja una copia de seguridad' },
      { flag: '-n', desc: 'Suprime la impresión automática (útil con el comando p)' },
      { flag: '-E / -r', desc: 'Expresión regular extendida: ( ) | + ? { } son operadores (en BRE van escapados \\( \\))' },
      { flag: '-e SCRIPT', desc: 'Agrega un script (repetible; se concatenan)' },
      { flag: '-f ARCHIVO', desc: 'Lee el script desde un archivo' },
    ],
    examples: ["sed 's/foo/bar/' archivo.txt", "sed -i 's/foo/bar/g' archivo.txt", "sed -i.bak 's/error/ok/' log.txt", "sed -n '/error/p' log.txt", "sed '2d' archivo.txt", "sed -E 's/[0-9]+/N/' datos.txt"],
    seeAlso: ['grep', 'awk', 'xargs'],
  },
  xargs: {
    name: 'xargs', section: '1', synopsis: 'xargs [OPCIONES] [COMANDO [ARGS]]',
    description: 'Construye y ejecuta comandos desde la entrada estándar: lee ítems separados por espacios (o por el delimitador elegido) y los agrega como argumentos del comando indicado (por defecto, echo). Ideal para combinar con find: find . -name "*.txt" | xargs rm',
    options: [
      { flag: '-n N', desc: 'Ejecutar como máximo N argumentos por invocación' },
      { flag: '-I STR', desc: 'Reemplazar STR en el comando por cada línea de entrada (ej: -I {} cp {} {}.bak)' },
      { flag: '-0', desc: 'Ítems separados por NUL en vez de por espacios (seguro con nombres con espacios)' },
      { flag: '-d DELIM', desc: 'Separar ítems por el carácter indicado (ej: -d "\\n" una línea por ítem)' },
      { flag: '-r', desc: 'No ejecutar el comando si la entrada está vacía' },
      { flag: '-t', desc: 'Mostrar el comando construido en stderr antes de ejecutarlo' },
      { flag: '-L N / -s N', desc: 'Máximo N líneas / N caracteres por invocación' },
      { flag: '-a ARCHIVO', desc: 'Leer los ítems desde un archivo en vez de stdin' },
    ],
    examples: ["find . -name '*.log' | xargs rm", "ls | xargs -n1 echo", "find . -name '*.txt' | xargs -I {} cp {} {}.bak"],
    seeAlso: ['find', 'sed'],
  },
  which: {
    name: 'which', section: '1', synopsis: 'which COMANDO...',
    description: 'Muestra la trayectoria completa del comando.',
    options: [],
    examples: ['which ls', 'which grep'],
  },
  whoami: {
    name: 'whoami', section: '1', synopsis: 'whoami',
    description: 'Muestra el nombre del usuario actual.',
    options: [],
    examples: ['whoami'],
  },
  chown: {
    name: 'chown', section: '1', synopsis: 'chown [OPCIONES] USUARIO[:GRUPO] ARCHIVO...',
    description: 'Cambia el dueño de un archivo o directorio.',
    options: [
      { flag: '-R', desc: 'Cambia recursivamente' },
    ],
    examples: ['chown usuario archivo.txt', 'chown -R usuario dir/'],
  },
  chgrp: {
    name: 'chgrp', section: '1', synopsis: 'chgrp [OPCIONES] GRUPO ARCHIVO...',
    description: 'Cambia el grupo de un archivo o directorio.',
    options: [
      { flag: '-R', desc: 'Cambia recursivamente' },
    ],
    examples: ['chgrp grupo archivo.txt', 'chgrp -R grupo dir/'],
  },
  clear: {
    name: 'clear', section: '1', synopsis: 'clear',
    description: 'Limpia la pantalla de la terminal.',
    options: [],
    examples: ['clear'],
  },
  history: {
    name: 'history', section: '1', synopsis: 'history',
    description: 'Muestra el historial de comandos ejecutados.',
    options: [],
    examples: ['history'],
  },
  tee: {
    name: 'tee', section: '1', synopsis: 'tee [OPCIONES] ARCHIVO...',
    description: 'Lee de la entrada estándar y escribe a la salida estándar y a archivos simultáneamente.',
    options: [
      { flag: '-a', desc: 'Agrega al archivo en lugar de sobrescribirlo' },
    ],
    examples: ['echo "texto" | tee archivo.txt', 'ls | tee listado.txt'],
  },
  less: {
    name: 'less', section: '1', synopsis: 'less ARCHIVO...',
    description: 'Visualiza archivos de texto página por página. Navegación: flechas, AvPag/RePag, q para salir.',
    options: [],
    examples: ['less archivo.txt'],
  },
  rmdir: {
    name: 'rmdir', section: '1', synopsis: 'rmdir DIRECTORIO...',
    description: 'Elimina directorios vacíos.',
    options: [],
    examples: ['rmdir dirm', 'rmdir dir1 dir2'],
  },
  more: {
    name: 'more', section: '1', synopsis: 'more [OPCIONES] ARCHIVO...',
    description: 'Visualiza archivos de texto página por página. Space para avanzar, q para salir.',
    options: [
      { flag: '-N', desc: 'Muestra N líneas por página' },
    ],
    examples: ['more archivo.txt', 'more -10 archivo.txt'],
  },
  ln: {
    name: 'ln', section: '1', synopsis: 'ln [OPCIONES] ORIGEN... DESTINO',
    description: 'Crea enlaces entre archivos. Sin opciones, crea enlaces duros. Con -s el destino puede no existir todavía (enlace colgante).',
    options: [
      { flag: '-s', desc: 'Crea un enlace simbólico (acepta destino inexistente)' },
    ],
    examples: ['ln archivo.txt enlace-duro', 'ln -s archivo.txt enlace-simbolico'],
  },
  cmp: {
    name: 'cmp', section: '1', synopsis: 'cmp [OPCIONES] ARCHIVO1 ARCHIVO2',
    description: 'Compara dos archivos byte a byte. Sin opciones muestra la primera diferencia; con -l lista todos los bytes distintos.',
    options: [
      { flag: '-l', desc: 'Lista byte por byte: número de byte (decimal) y valores octales de ambos archivos' },
    ],
    examples: ['cmp a.txt b.txt', 'cmp -l a.bin b.bin'],
    seeAlso: ['diff'],
  },
  diff: {
    name: 'diff', section: '1', synopsis: 'diff ARCHIVO1 ARCHIVO2',
    description: 'Compara dos archivos línea por línea y muestra las diferencias.',
    options: [],
    examples: ['diff a.txt b.txt'],
  },
  date: {
    name: 'date', section: '1', synopsis: 'date [+FORMATO] [-d FECHA]',
    description: 'Muestra la fecha y hora actual del sistema. -d acepta fechas ISO (2024-01-15), today/tomorrow/yesterday y relativos (+1 day); una fecha inválida da error. +FORMATO usa tokens %Y %m %d %H %M %S %F %T.',
    options: [
      { flag: '-d FECHA', desc: 'Muestra la fecha indicada en vez de la actual' },
      { flag: '+FORMATO', desc: 'Formato de salida (%Y%m%d, %F, %T...)' },
    ],
    examples: ['date', 'date +%Y%m%d', 'date -d 2024-01-15 +%F'],
  },
  cal: {
    name: 'cal', section: '1', synopsis: 'cal',
    description: 'Muestra un calendario del mes actual.',
    options: [],
    examples: ['cal'],
  },
  shutdown: {
    name: 'shutdown', section: '8', synopsis: 'shutdown [OPCIONES] [TIEMPO] [MENSAJE]',
    description: 'Apaga o reinicia el sistema simulado. TIEMPO puede ser now, +n (minutos) o HH:MM.',
    options: [
      { flag: '-h', desc: 'Apagar (halt)' },
      { flag: '-r', desc: 'Reiniciar (reboot)' },
      { flag: '-c', desc: 'Cancela un apagado/reinicio programado' },
      { flag: 'now / +n / HH:MM', desc: 'Momento: ahora, en n minutos, o a una hora' },
    ],
    examples: ['shutdown now', 'shutdown -r +10 "mantenimiento"', 'shutdown -c'],
  },
  exit: {
    name: 'exit', section: '1', synopsis: 'exit',
    description: 'Sale de la terminal simulada.',
    options: [],
    examples: ['exit'],
  },
  tar: {
    name: 'tar', section: '1', synopsis: 'tar [OPERACIÓN] [OPCIONES] ARCHIVO.tar [ARCHIVOS]...',
    description: 'Crea, visualiza o extrae archivos de empaquetado tar. La operación se indica con una combinación de letras sin guión (cvf, tvf, xvf).',
    options: [
      { flag: 'c', desc: 'Crear un nuevo archivo tar' },
      { flag: 'x', desc: 'Extraer archivos del tar' },
      { flag: 't', desc: 'Listar contenido del tar' },
      { flag: 'r', desc: 'Agregar archivos al final de un tar existente' },
      { flag: 'v', desc: 'Modo verbose (muestra los archivos)' },
      { flag: 'f', desc: 'Especifica el nombre del archivo tar' },
      { flag: 'z', desc: 'Comprime/descomprime con gzip (.tar.gz)' },
      { flag: 'j', desc: 'Comprime/descomprime con bzip2 (.tar.bz2)' },
      { flag: '-C DIR', desc: 'Extrae (o crea) entrando primero en DIR' },
    ],
    examples: ['tar cvf respaldo.tar dir1 dir2', 'tar czvf backup.tar.gz documentos/', 'tar tvf respaldo.tar', 'tar xvf respaldo.tar -C /tmp/restore', 'tar -rvf backup.tar nuevo.txt'],
  },
  gzip: {
    name: 'gzip', section: '1', synopsis: 'gzip [OPCIONES] ARCHIVO...',
    description: 'Comprime archivos (extensión .gz) y elimina el original, salvo con -k o -c.',
    options: [
      { flag: '-1 a -9', desc: 'Nivel de compresión (1 = más rápido, 9 = mayor compresión)' },
      { flag: '-k', desc: 'Conserva el archivo original' },
      { flag: '-c', desc: 'Escribe a la salida estándar sin crear archivo' },
      { flag: '-d', desc: 'Descomprime (equivale a gunzip)' },
    ],
    examples: ['gzip archivo.txt', 'gzip -9 notas.txt', 'gzip -dc notas.txt.gz'],
    seeAlso: ['gunzip', 'zcat', 'compress'],
  },
  gunzip: {
    name: 'gunzip', section: '1', synopsis: 'gunzip [OPCIONES] ARCHIVO.gz...',
    description: 'Descomprime archivos comprimidos con gzip (extensión .gz) y elimina el .gz.',
    options: [
      { flag: '-k', desc: 'Conserva el archivo .gz' },
      { flag: '-c', desc: 'Escribe el contenido descomprimido a la salida estándar' },
    ],
    examples: ['gunzip archivo.txt.gz'],
    seeAlso: ['gzip', 'zcat'],
  },
  df: {
    name: 'df', section: '1', synopsis: 'df [OPCIONES]',
    description: 'Muestra un informe del espacio de disco utilizado y disponible en cada sistema de archivos montado.',
    options: [
      { flag: '-h', desc: 'Muestra los tamaños en formato legible (human-readable)' },
      { flag: '-m', desc: 'Tamaños en megabytes' },
      { flag: '-k', desc: 'Tamaños en kilobytes (por defecto, bloques de 1K)' },
      { flag: '-i', desc: 'Uso de i-nodos en lugar de bloques' },
    ],
    examples: ['df', 'df -h', 'df -i && df -m', 'df -h /home'],
  },
  du: {
    name: 'du', section: '1', synopsis: 'du [OPCIONES] [ARCHIVO]...',
    description: 'Estima el uso de espacio de disco de archivos y directorios.',
    options: [
      { flag: '-h', desc: 'Formato legible' },
      { flag: '-s', desc: 'Muestra solo el total' },
      { flag: '-k / -m / -b', desc: 'Tamaño en KB, MB o bytes (con -s, -sb = bytes exactos)' },
      { flag: '--max-depth=N', desc: 'Limita la profundidad de los subdirectorios mostrados' },
    ],
    examples: ['du -h', 'du /home/usuario', 'du | sort -k1nr', 'du -sh proyectos', 'du --max-depth=1 /home/usuario'],
  },
  free: {
    name: 'free', section: '1', synopsis: 'free [OPCIONES]',
    description: 'Muestra la cantidad de memoria libre y usada en el sistema.',
    options: [
      { flag: '-m', desc: 'Muestra en megabytes' },
      { flag: '-k', desc: 'Muestra en kilobytes' },
      { flag: '-b', desc: 'Muestra en bytes' },
      { flag: '-g', desc: 'Muestra en gigabytes' },
      { flag: '-h', desc: 'Formato legible' },
      { flag: '-s N', desc: 'Actualiza cada N segundos (N muestras idénticas en el simulador)' },
      { flag: '-t', desc: 'Muestra totales' },
      { flag: '-w', desc: 'Muestra buffers/caché en dos columnas' },
    ],
    examples: ['free', 'free -m', 'free -m -s 2', 'free -s 5 -m -t'],
  },
  ps: {
    name: 'ps', section: '1', synopsis: 'ps [OPCIONES]',
    description: 'Muestra una lista de los procesos activos en el sistema.',
    options: [
      { flag: '-l', desc: 'Formato largo (muestra PRI, NI, SZ, etc.)' },
      { flag: '-e / -f / -ef', desc: 'Todos los procesos, formato completo con PPID y comando' },
      { flag: '-aux', desc: 'Todos los procesos, formato BSD (%CPU, %MEM, VSZ, RSS, STAT...)' },
      { flag: '-u USUARIO', desc: 'Solo procesos del usuario indicado' },
      { flag: '-p PID', desc: 'Solo el proceso indicado' },
      { flag: '-t TTY', desc: 'Solo procesos de la terminal indicada' },
      { flag: '-r', desc: 'Solo procesos en ejecución' },
      { flag: '--no-headers', desc: 'Omite la línea de encabezado (útil para contar con wc -l)' },
    ],
    examples: ['ps', 'ps -l', 'ps -ef', 'ps -aux', 'ps -u usuario', 'ps -ef --no-headers | wc -l'],
  },
  kill: {
    name: 'kill', section: '1', synopsis: 'kill [SEÑAL] PID',
    description: 'Envía una señal a un proceso. Por defecto envía SIGTERM (15).',
    options: [
      { flag: '-9', desc: 'SIGKILL: fuerza la terminación inmediata' },
      { flag: '-19', desc: 'SIGSTOP: detiene (suspende) el proceso' },
      { flag: '-18', desc: 'SIGCONT: reanuda un proceso detenido' },
    ],
    examples: ['kill 1234', 'kill -9 1234', 'kill -19 1234'],
  },
  top: {
    name: 'top', section: '1', synopsis: 'top',
    description: 'Muestra una vista dinámica en tiempo real de los procesos del sistema. Se actualiza cada 3 segundos por defecto.',
    options: [],
    examples: ['top'],
  },
  mount: {
    name: 'mount', section: '8', synopsis: 'mount [OPCIONES] [DISPOSITIVO] [PUNTO_MONTAJE]',
    description: 'Muestra los sistemas de archivos montados o monta un dispositivo en un punto de montaje.',
    options: [
      { flag: '-o opciones', desc: 'Opciones de montaje (ro, user, noauto, etc.)' },
      { flag: '-t tipo', desc: 'Tipo de sistema de archivos (ext4, vfat, iso9660, etc.)' },
    ],
    examples: ['mount', 'mount /dev/sdc1 /media/usb'],
    seeAlso: ['umount', 'fstab'],
  },
  umount: {
    name: 'umount', section: '8', synopsis: 'umount DISPOSITIVO|PUNTO_MONTAJE',
    description: 'Desmonta un sistema de archivos montado. No debe estar en uso (no estar en el punto de montaje ni tener archivos abiertos).',
    options: [
      { flag: '-a', desc: 'Desmonta todos los sistemas de archivos desmontables (según fstab)' },
      { flag: '-r', desc: 'Remonta en solo lectura si no puede desmontar' },
    ],
    examples: ['umount /media/usb', 'umount /dev/sdc1', 'umount -a'],
    seeAlso: ['mount', 'fstab'],
  },
  env: {
    name: 'env', section: '1', synopsis: 'env',
    description: 'Muestra las variables de entorno actuales.',
    options: [],
    examples: ['env', 'env | head -4'],
  },
  export: {
    name: 'export', section: '1', synopsis: 'export [NOMBRE=VALOR]...',
    description: 'Convierte una variable local en variable de entorno, haciéndola visible para procesos hijos.',
    options: [],
    examples: ['export MI_VAR=valor', 'b=/ruta && export b'],
  },
  set: {
    name: 'set', section: '1', synopsis: 'set [OPCIONES]',
    description: 'Sin opciones muestra todas las variables de la shell actual. Con -x activa la traza de comandos (+ comando antes de correr) y con +x la desactiva; las demás opciones (set -e, -u...) se aceptan en scripts.',
    options: [
      { flag: '-x', desc: 'Activar la traza: cada comando se muestra expandido antes de ejecutarse' },
      { flag: '+x', desc: 'Desactivar la traza' },
      { flag: '-o xtrace', desc: 'Equivalente a set -x' },
    ],
    examples: ['set', 'set -x', 'set +x'],
    seeAlso: ['export', 'alias'],
  },
  alias: {
    name: 'alias', section: '1', synopsis: 'alias [NOMBRE[=VALOR]...]',
    description: 'Define o muestra alias de la shell: atajos que se expanden en posición de comando. Sin argumentos lista todos. Los definidos en ~/.bashrc ya están activos al abrir la terminal (por ejemplo ll). Para que persistan entre sesiones, definilos en ~/.bashrc.',
    options: [
      { flag: 'NOMBRE=VALOR', desc: 'Crear o redefinir el alias (valor entre comillas si tiene espacios)' },
      { flag: 'NOMBRE', desc: 'Mostrar el valor del alias indicado' },
    ],
    examples: ["alias ll='ls -la'", 'alias', 'alias ll'],
    seeAlso: ['unalias', 'source', 'set'],
  },
  unalias: {
    name: 'unalias', section: '1', synopsis: 'unalias [-a] NOMBRE...',
    description: 'Elimina alias definidos con alias en la sesión actual.',
    options: [
      { flag: '-a', desc: 'Eliminar todos los alias' },
      { flag: 'NOMBRE', desc: 'Alias a eliminar' },
    ],
    examples: ['unalias ll', 'unalias -a'],
    seeAlso: ['alias'],
  },
  useradd: {
    name: 'useradd', section: '8', synopsis: 'useradd [OPCIONES] USUARIO',
    description: 'Crea un nuevo usuario en el sistema.',
    options: [
      { flag: '-u UID', desc: 'Asigna un número de usuario específico' },
      { flag: '-g GRUPO', desc: 'Grupo primario del usuario' },
      { flag: '-G GRUPOS', desc: 'Grupos secundarios (separados por coma)' },
      { flag: '-d HOME', desc: 'Directorio home (por defecto /home/USUARIO)' },
      { flag: '-m', desc: 'Crea el directorio home si no existe' },
      { flag: '-c COMENTARIO', desc: 'Comentario GECOS (5.º campo de /etc/passwd)' },
      { flag: '-s SHELL', desc: 'Shell de inicio (por defecto /bin/bash)' },
      { flag: '-e FECHA', desc: 'Fecha de expiración de la cuenta (AAAA-MM-DD, en /etc/shadow)' },
    ],
    examples: ['useradd usuario20', 'useradd -u 710 -g gru50 usuario20', 'useradd -u 1010 -g curso -d /home/ana -m -c "Ana Perez" -s /bin/bash -e 2027-12-31 ana'],
  },
  userdel: {
    name: 'userdel', section: '8', synopsis: 'userdel [OPCIONES] USUARIO',
    description: 'Elimina un usuario del sistema. Precaución: los archivos del usuario quedan huérfanos.',
    options: [
      { flag: '-r', desc: 'Elimina también el home directory y los archivos' },
    ],
    examples: ['userdel pepe'],
  },
  usermod: {
    name: 'usermod', section: '8', synopsis: 'usermod [OPCIONES] USUARIO',
    description: 'Modifica la información de un usuario existente.',
    options: [
      { flag: '-l NOMBRE', desc: 'Cambia el nombre de login del usuario' },
      { flag: '-u UID', desc: 'Cambia el UID del usuario' },
      { flag: '-aG GRUPOS', desc: 'Agrega el usuario a los grupos secundarios indicados (sin quitarlo de los anteriores)' },
      { flag: '-G GRUPOS', desc: 'Reemplaza los grupos secundarios del usuario' },
      { flag: '-d HOME', desc: 'Cambia el directorio home' },
      { flag: '-s SHELL', desc: 'Cambia la shell de inicio' },
    ],
    examples: ['usermod -l pepe usuario20', 'usermod -aG curso usuario'],
  },
  groupadd: {
    name: 'groupadd', section: '8', synopsis: 'groupadd [OPCIONES] GRUPO',
    description: 'Crea un nuevo grupo en el sistema.',
    options: [
      { flag: '-g GID', desc: 'Asigna un número de grupo específico' },
    ],
    examples: ['groupadd alumnos', 'groupadd -g 830 alumnos'],
  },
  groupmod: {
    name: 'groupmod', section: '8', synopsis: 'groupmod [OPCIONES] GRUPO',
    description: 'Modifica la información de un grupo existente.',
    options: [
      { flag: '-n NOMBRE', desc: 'Cambia el nombre del grupo' },
      { flag: '-g GID', desc: 'Cambia el GID del grupo' },
    ],
    examples: ['groupmod -n curso alumnos', 'groupmod -g 510 curso'],
  },
  at: {
    name: 'at', section: '1', synopsis: 'at HORA [FECHA]',
    description: 'Ejecuta comandos en un momento determinado (una sola vez). Los comandos se leen de la entrada estándar o como argumentos finales. Formatos: HH:MM, now + N minutes/hours/days, tomorrow, midnight, noon.',
    options: [],
    examples: ['at 12:00', 'at now + 5 minutes', 'echo "ps -ef > /tmp/procesos.txt" | at now + 30 minutes'],
    seeAlso: ['batch', 'cron', 'crontab'],
  },
  batch: {
    name: 'batch', section: '1', synopsis: 'batch',
    description: 'Ejecuta comandos cuando la carga del sistema lo permita (en momentos de baja carga).',
    options: [],
    examples: ['batch'],
    seeAlso: ['at', 'cron'],
  },
  cron: {
    name: 'cron', section: '8', synopsis: 'cron',
    description: 'Demonio que ejecuta tareas periódicamente según lo configurado en crontab.',
    options: [],
    examples: [],
    seeAlso: ['crontab'],
  },
  crontab: {
    name: 'crontab', section: '1', synopsis: 'crontab [OPCIONES]',
    description: 'Gestiona las tareas programadas (cron jobs). Cada línea tiene 5 campos: minuto hora día-del-mes mes día-de-la-semana comando. Los valores pueden ser números, rangos (1-5), listas (1,3,5), asteriscos (*) o pasos (*/2).',
    options: [
      { flag: '-l', desc: 'Lista las tareas crontab del usuario' },
      { flag: '-e', desc: 'Edita las tareas crontab' },
      { flag: '-r', desc: 'Elimina las tareas crontab' },
    ],
    examples: ['crontab -l', '30 18 * 5 3 ps', '*/30 * 20 * * ps', '40 8 1-5 * * ps'],
    seeAlso: ['cron', 'at'],
  },
  vmstat: {
    name: 'vmstat', section: '1', synopsis: 'vmstat [INTERVALO] [CONTEO]',
    description: 'Muestra información sobre procesos, memoria, paginación, bloques de E/S, swaping y actividad de la CPU. Proporciona un resumen del sistema.',
    options: [
      { flag: 'INTERVALO', desc: 'Intervalo en segundos entre actualizaciones' },
      { flag: 'CONTEO', desc: 'Número de actualizaciones a mostrar' },
    ],
    examples: ['vmstat', 'vmstat 4 6', 'vmstat 5 3', 'vmstat 4 9 > infosis'],
  },
  stat: {
    name: 'stat', section: '1', synopsis: 'stat [OPCIONES] ARCHIVO...',
    description: 'Muestra el estado (metadatos) de archivos: tamaño, inodo, permisos, dueño y tiempos. Sin -L, sobre un enlace simbólico muestra el enlace mismo.',
    options: [
      { flag: '-c FORMATO', desc: 'Formato a medida: %n nombre, %s tamaño, %F tipo, %a permisos octal, %A permisos, %U dueño, %G grupo, %i inodo' },
      { flag: '-L', desc: 'Seguir enlaces simbólicos (mostrar el destino)' },
    ],
    examples: ['stat notas.txt', "stat -c '%s %n' *.txt", 'stat -L enlace'],
    seeAlso: ['file', 'ls'],
  },
  file: {
    name: 'file', section: '1', synopsis: 'file [OPCIONES] ARCHIVO...',
    description: 'Determina el tipo de un archivo por su contenido (magic numbers): texto, script, ejecutable ELF, tar, gzip, zip, directorio o enlace.',
    options: [
      { flag: '-L', desc: 'Seguir enlaces simbólicos' },
    ],
    examples: ['file /bin/bash', 'file paquete.tar.gz', 'file script.sh'],
    seeAlso: ['stat', 'ls'],
  },
  tree: {
    name: 'tree', section: '1', synopsis: 'tree [OPCIONES] [DIRECTORIO]',
    description: 'Muestra un directorio como árbol jerárquico con conectores, y un resumen final de directorios y archivos.',
    options: [
      { flag: '-a', desc: 'Mostrar también los archivos ocultos' },
      { flag: '-d', desc: 'Mostrar solo directorios' },
      { flag: '-L nivel', desc: 'Descender hasta el nivel indicado' },
    ],
    examples: ['tree', 'tree documentos', 'tree -L 2 /home/usuario'],
    seeAlso: ['ls', 'find'],
  },
  pstree: {
    name: 'pstree', section: '1', synopsis: 'pstree [PID]',
    description: 'Muestra los procesos en forma de árbol según sus ppid. Con un PID, solo el subárbol de ese proceso.',
    options: [
      { flag: 'PID', desc: 'Mostrar el subárbol del proceso indicado' },
    ],
    examples: ['pstree', 'pstree 1234'],
    seeAlso: ['ps', 'top'],
  },
  ss: {
    name: 'ss', section: '8', synopsis: 'ss [OPCIONES]',
    description: 'Muestra los sockets de red: estado, direcciones locales y remotas, y (con -p) el proceso dueño.',
    options: [
      { flag: '-t', desc: 'Solo sockets TCP' },
      { flag: '-u', desc: 'Solo sockets UDP' },
      { flag: '-l', desc: 'Solo sockets en escucha' },
      { flag: '-n', desc: 'Mostrar puertos numéricos (sin resolver nombres de servicio)' },
      { flag: '-p', desc: 'Mostrar el proceso dueño (como usuario común solo se ven los propios)' },
    ],
    examples: ['ss -tlnp', 'ss -n', 'sudo ss -tlnp'],
    seeAlso: ['ps', 'pstree'],
  },
  w: {
    name: 'w', section: '1', synopsis: 'w [USUARIO]',
    description: 'Muestra quién está logueado en el sistema, desde cuándo, y qué está ejecutando en cada terminal.',
    options: [
      { flag: 'USUARIO', desc: 'Filtrar por usuario' },
    ],
    examples: ['w', 'w usuario'],
    seeAlso: ['who', 'uptime', 'ps'],
  },
  dmesg: {
    name: 'dmesg', section: '8', synopsis: 'dmesg [ARCHIVO]',
    description: 'Imprime el buffer de mensajes del kernel (arranque, montajes de sistemas de archivos, servicios). Con un archivo, imprime su contenido.',
    options: [
      { flag: 'ARCHIVO', desc: 'Leer los mensajes desde un archivo en vez del buffer' },
    ],
    examples: ['dmesg', 'dmesg /var/log/dmesg'],
    seeAlso: ['mount', 'df'],
  },
  systemctl: {
    name: 'systemctl', section: '1', synopsis: 'systemctl [VERBO] [UNIDAD]',
    description: 'Controla systemd y los servicios del sistema: consulta el estado de una unidad y la arranca, para o reinicia. Arrancar, parar, habilitar y deshabilitar requiere root (sudo). Las unidades viven en la tabla de procesos: parar sshd, por ejemplo, también apaga el puerto 22 en ss.',
    options: [
      { flag: 'status [UNIDAD]', desc: 'Estado detallado de una unidad (sin unidad: lista de unidades)' },
      { flag: 'is-active UNIDAD', desc: 'Imprime active/inactive; exit 0 solo si está activa' },
      { flag: 'is-enabled UNIDAD', desc: 'Imprime enabled/disabled según el arranque del sistema' },
      { flag: 'start|stop|restart|reload UNIDAD', desc: 'Arranca, para, reinicia o recarga la unidad (requiere root)' },
      { flag: 'enable|disable UNIDAD', desc: 'Habilita/deshabilita el inicio automático al bootear (requiere root)' },
      { flag: 'list-units', desc: 'Lista las unidades cargadas con su estado' },
      { flag: 'daemon-reload', desc: 'Relee la configuración de systemd (requiere root)' },
    ],
    examples: ['systemctl status sshd', 'systemctl is-active cron', 'sudo systemctl restart sshd', 'sudo systemctl stop bluetooth'],
    seeAlso: ['ps', 'pstree', 'journalctl', 'ss'],
  },
  journalctl: {
    name: 'journalctl', section: '1', synopsis: 'journalctl [OPCIONES]',
    description: 'Muestra el journal de systemd: mensajes del arranque, de los servicios y las acciones de systemctl de la sesión. También aparecen los mensajes enviados con wall y write.',
    options: [
      { flag: '-n N', desc: 'Mostrar solo las últimas N entradas (también -nN)' },
      { flag: '-u UNIDAD', desc: 'Filtrar por unidad o servicio (ssh, cron...)' },
      { flag: '-p NIVEL', desc: 'Filtrar por prioridad: emerg, alert, crit, err, warning, notice, info' },
      { flag: '--no-pager', desc: 'No usar paginador (en el simulador no tiene efecto)' },
    ],
    examples: ['journalctl', 'journalctl -u sshd', 'journalctl -n 5', 'journalctl -p err'],
    seeAlso: ['systemctl', 'dmesg', 'wall'],
  },
  dd: {
    name: 'dd', section: '1', synopsis: 'dd if=ORIGEN of=DESTINO [bs=TAMAÑO] [count=N]',
    description: 'Copia un archivo con conversión y formateo. Se usa para crear archivos de tamaño específico, copias de seguridad, etc.',
    options: [
      { flag: 'if=ARCHIVO', desc: 'Archivo de origen (input file)' },
      { flag: 'of=ARCHIVO', desc: 'Archivo de destino (output file)' },
      { flag: 'bs=N', desc: 'Tamaño de bloque en bytes' },
      { flag: 'count=N', desc: 'Número de bloques a copiar' },
    ],
    examples: ['dd if=/dev/zero of=filesw bs=1024 count=1536'],
    seeAlso: ['mkswap', 'swapon'],
  },
  mkswap: {
    name: 'mkswap', section: '8', synopsis: 'mkswap DISPOSITIVO [TAMAÑO]',
    description: 'Configura un área de intercambio (swap) en un dispositivo o archivo.',
    options: [],
    examples: ['mkswap filesw 1536'],
    seeAlso: ['swapon', 'dd'],
  },
  swapon: {
    name: 'swapon', section: '8', synopsis: 'swapon [OPCIONES] DISPOSITIVO',
    description: 'Activa un área de intercambio (swap) en el sistema.',
    options: [
      { flag: '-s', desc: 'Muestra un resumen de las áreas de swap activas' },
    ],
    examples: ['swapon filesw', 'swapon -s'],
    seeAlso: ['mkswap', 'dd', 'swapoff'],
  },
  quota: {
    name: 'quota', section: '1', synopsis: 'quota [OPCIONES] [USUARIO]',
    description: 'Muestra el uso de disco y los límites (cuotas) asignados a un usuario.',
    options: [
      { flag: '-u', desc: 'Cuota de disco del usuario (por defecto)' },
      { flag: '-v', desc: 'Muestra información detallada aunque sea cero' },
    ],
    examples: ['quota', 'quota -u usuario', 'quota -v'],
  },
  vi: {
    name: 'vi', section: '1', synopsis: 'vi [OPCIONES] [ARCHIVO]',
    description: 'Editor de texto visual modal. Arranca en modo normal: i inserta, ESC vuelve a normal, :w guarda, :wq guarda y sale, :q sale, :q! sale sin guardar. Soporta x, dd, u (deshacer), o/O, A, flechas e hjkl.',
    options: [
      { flag: '+N', desc: 'Abre el archivo en la línea N' },
      { flag: '+', desc: 'Abre el archivo en la última línea' },
      { flag: 'i / a / A / o / O', desc: 'Entran al modo insertar (antes, después, fin de línea, línea nueva abajo/arriba)' },
      { flag: 'x / dd / u', desc: 'Borra carácter, borra línea, deshace' },
    ],
    examples: ['vi archivo.txt', 'vi +5 archivo.txt', 'vi script.sh'],
    seeAlso: ['vim', 'nano', 'gedit'],
  },
  vim: {
    name: 'vim', section: '1', synopsis: 'vim [OPCIONES] [ARCHIVO]',
    description: 'Versión mejorada de vi, con la misma interfaz modal de este simulador.',
    options: [
      { flag: 'i / ESC', desc: 'Modo insertar / modo normal' },
      { flag: ':w :wq :q :q!', desc: 'Guardar, guardar y salir, salir, salir sin guardar' },
    ],
    examples: ['vim script.sh', 'vim notas.txt'],
    seeAlso: ['vi', 'nano', 'gedit'],
  },
  nano: {
    name: 'nano', section: '1', synopsis: 'nano [OPCIONES] [ARCHIVO]',
    description: 'Editor de texto simple para terminal: escribís directo y usás atajos con Ctrl. Ideal para crear scripts y archivos de práctica.',
    options: [
      { flag: '^O (Ctrl+O o Ctrl+S)', desc: 'Guardar el archivo' },
      { flag: '^X (Ctrl+X)', desc: 'Salir (pregunta si hay cambios sin guardar)' },
      { flag: '^K / ^U', desc: 'Cortar la línea actual / pegarla' },
      { flag: '^A / ^E', desc: 'Ir al inicio / fin de la línea' },
    ],
    examples: ['nano script.sh', 'nano notas.txt'],
    seeAlso: ['vi', 'vim', 'gedit'],
  },
  gedit: {
    name: 'gedit', section: '1', synopsis: 'gedit [ARCHIVO]',
    description: 'Editor de texto gráfico (ventana con botones Guardar/Cerrar). En este simulador se abre como panel dentro de la terminal.',
    options: [
      { flag: 'Ctrl+S', desc: 'Guardar' },
      { flag: 'Ctrl+X', desc: 'Cerrar (pregunta si hay cambios sin guardar)' },
    ],
    examples: ['gedit script.sh', 'gedit /etc/passwd'],
    seeAlso: ['nano', 'vi', 'vim'],
  },
  bash: {
    name: 'bash', section: '1', synopsis: 'bash [OPCIONES] [ARCHIVO] [ARGS]',
    description: 'Intérprete de comandos: ejecuta un script en archivo (cualquier nombre, sin +x) o un comando con -c. El script corre en una subshell: sus variables no quedan en tu sesión.',
    options: [
      { flag: '-c COMANDO', desc: "Ejecuta el comando indicado y sale (bash -c 'echo hola')" },
      { flag: '-e / -x / -u', desc: 'Sale con error, traza cada comando, error con variables no definidas' },
    ],
    examples: ['bash script.sh', 'bash hola', "bash -c 'echo hola'", 'bash script.sh | grep error'],
    seeAlso: ['sh', 'source', 'chmod'],
  },
  sh: {
    name: 'sh', section: '1', synopsis: 'sh [OPCIONES] [ARCHIVO] [ARGS]',
    description: 'Intérprete de comandos (en este simulador, igual que bash): ejecuta el script indicado sin necesitar permiso +x.',
    options: [
      { flag: '-c COMANDO', desc: 'Ejecuta el comando indicado y sale' },
      { flag: '-e / -x / -u', desc: 'Mismas que bash' },
    ],
    examples: ['sh script.sh', 'sh hola', 'sh -x script.sh'],
    seeAlso: ['bash', 'source', 'chmod'],
  },
  source: {
    name: 'source', section: '1', synopsis: 'source ARCHIVO',
    description: 'Ejecuta el script EN LA SHELL ACTUAL (a diferencia de bash/sh, que usan subshell): las variables asignadas quedan definidas en tu sesión. Su forma corta clásica es el comando `.`.',
    options: [],
    examples: ['source config.sh', '. variables.sh', 'echo $MI_VAR'],
    seeAlso: ['bash', 'sh', 'export'],
  },
  '.': {
    name: '.', section: '1', synopsis: '. ARCHIVO',
    description: 'Forma corta de source: ejecuta el script en la shell actual; las variables asignadas persisten en tu sesión.',
    options: [],
    examples: ['. variables.sh', '. ./config.sh'],
    seeAlso: ['source', 'bash', 'sh'],
  },
  egrep: {
    name: 'egrep', section: '1', synopsis: 'egrep [OPCIONES] PATRÓN [ARCHIVO]...',
    description: 'Igual que grep -E: expresiones regulares extendidas ((a|b), +, *, ? sin escapar).',
    options: [
      { flag: '-n / -i / -v / -q / -c / -l', desc: 'Mismas opciones que grep' },
    ],
    examples: ["egrep '^(root|usuario):' /etc/passwd"],
    seeAlso: ['grep', 'fgrep'],
  },
  fgrep: {
    name: 'fgrep', section: '1', synopsis: 'fgrep [OPCIONES] PATRÓN [ARCHIVO]...',
    description: 'Igual que grep -F: patrones de texto fijo. Con -f lee los patrones desde un archivo.',
    options: [
      { flag: '-f ARCHIVO_PATRONES', desc: 'Patrones desde archivo, uno por línea (ej: fgrep -f patrones.txt notas.txt)' },
      { flag: '-n / -i / -v / -q / -c / -l', desc: 'Mismas opciones que grep' },
    ],
    examples: ['fgrep -f patrones.txt notas.txt'],
    seeAlso: ['grep', 'egrep'],
  },
  tr: {
    name: 'tr', section: '1', synopsis: 'tr [OPCIONES] SET1 [SET2]',
    description: 'Traduce, elimina o reemplaza caracteres leyendo de la entrada estándar. Soporta rangos a-z.',
    options: [
      { flag: '-s', desc: "Reemplaza secuencias repetidas por una sola (tr -s ' ')" },
      { flag: '-d', desc: 'Elimina los caracteres de SET1' },
      { flag: "'a-z' 'A-Z'", desc: 'Convierte minúsculas en mayúsculas (y viceversa)' },
    ],
    examples: ["tr 'a-z' 'A-Z' < notas.txt", "tr -s ' ' < ps.txt", "tr -d '0-9'"],
    seeAlso: ['grep', 'cut'],
  },
  split: {
    name: 'split', section: '1', synopsis: 'split [OPCIONES] ARCHIVO [PREFIJO]',
    description: 'Divide un archivo en piezas (por defecto prefijo xaa, xab...). Se reunifican con cat prefijo* > original.',
    options: [
      { flag: '-l N', desc: 'N líneas por pieza' },
      { flag: '-b N', desc: 'N bytes por pieza (ej: -b 1024)' },
      { flag: '-C N', desc: 'N bytes por pieza sin cortar líneas' },
      { flag: '-a N', desc: 'Largo del sufijo (por defecto 2: aa, ab...)' },
    ],
    examples: ['split -l 5 letras parte_', 'split -b 1024 backup.tar.gz parte_', 'cat parte_* > reunido'],
    seeAlso: ['cat', 'tar'],
  },
  zcat: {
    name: 'zcat', section: '1', synopsis: 'zcat ARCHIVO.gz|.Z',
    description: 'Muestra el contenido descomprimido de un archivo gzip (.gz) o compress (.Z) sin descomprimirlo en disco.',
    options: [],
    examples: ['zcat notas.txt.gz | head -n 2', 'zcat informe.txt.Z'],
    seeAlso: ['gzip', 'gunzip', 'compress'],
  },
  compress: {
    name: 'compress', section: '1', synopsis: 'compress [OPCIONES] ARCHIVO...',
    description: 'Comprime archivos al formato Unix .Z (deja el original con sufijo .Z y elimina el sin comprimir, salvo -k).',
    options: [
      { flag: '-k', desc: 'Conserva el archivo original' },
      { flag: '-c', desc: 'Escribe a la salida estándar' },
      { flag: '-d', desc: 'Descomprime (equivale a uncompress)' },
    ],
    examples: ['compress informe.txt', 'zcat informe.txt.Z'],
    seeAlso: ['uncompress', 'zcat', 'gzip'],
  },
  uncompress: {
    name: 'uncompress', section: '1', synopsis: 'uncompress [OPCIONES] ARCHIVO.Z...',
    description: 'Descomprime archivos .Z creados con compress y elimina el .Z.',
    options: [
      { flag: '-k', desc: 'Conserva el archivo .Z' },
      { flag: '-c', desc: 'Escribe el contenido a la salida estándar' },
    ],
    examples: ['uncompress informe.txt.Z'],
    seeAlso: ['compress', 'zcat'],
  },
  zip: {
    name: 'zip', section: '1', synopsis: 'zip ARCHIVO.zip ARCHIVO...',
    description: 'Empaqueta y comprime archivos en un .zip.',
    options: [],
    examples: ['zip respaldo.zip dir1'],
    seeAlso: ['unzip', 'tar'],
  },
  unzip: {
    name: 'unzip', section: '1', synopsis: 'unzip ARCHIVO.zip',
    description: 'Extrae el contenido de un archivo .zip.',
    options: [],
    examples: ['unzip respaldo.zip'],
    seeAlso: ['zip'],
  },
  uptime: {
    name: 'uptime', section: '1', synopsis: 'uptime',
    description: 'Muestra cuánto tiempo lleva encendido el sistema, cuántos usuarios hay conectados y la carga.',
    options: [],
    examples: ['uptime'],
    seeAlso: ['who', 'ps'],
  },
  nice: {
    name: 'nice', section: '1', synopsis: 'nice [-n N] COMANDO',
    description: 'Ejecuta un comando con prioridad (nice) N: rango -20 (máxima) a 19 (mínima), por defecto 10.',
    options: [
      { flag: '-n N', desc: 'Valor de prioridad: -20 a 19' },
    ],
    examples: ['nice -n 5 ps', 'nice -n -10 top'],
    seeAlso: ['renice', 'ps'],
  },
  renice: {
    name: 'renice', section: '8', synopsis: 'renice PRIORIDAD PID...',
    description: 'Cambia la prioridad (nice) de procesos en ejecución.',
    options: [],
    examples: ['renice 5 1234'],
    seeAlso: ['nice', 'ps'],
  },
  jobs: {
    name: 'jobs', section: '1', synopsis: 'jobs',
    description: 'Muestra los trabajos del shell (procesos en segundo plano o suspendidos) con su estado.',
    options: [],
    examples: ['jobs'],
    seeAlso: ['bg', 'fg', 'ps'],
  },
  bg: {
    name: 'bg', section: '1', synopsis: 'bg [%N]',
    description: 'Continúa un trabajo suspendido en segundo plano.',
    options: [],
    examples: ['bg %1'],
    seeAlso: ['fg', 'jobs'],
  },
  fg: {
    name: 'fg', section: '1', synopsis: 'fg [%N]',
    description: 'Trae un trabajo en segundo plano al primer plano.',
    options: [],
    examples: ['fg %1'],
    seeAlso: ['bg', 'jobs'],
  },
  read: {
    name: 'read', section: '1', synopsis: 'read [-p PROMPT] VARIABLE',
    description: 'Lee una línea de la entrada estándar y la guarda en VARIABLE. En scripts consume la entrada programada.',
    options: [
      { flag: '-p PROMPT', desc: 'Muestra PROMPT antes de leer' },
    ],
    examples: ['read -p "Nombre: " nom', 'read op'],
    seeAlso: ['echo'],
  },
  awk: {
    name: 'awk', section: '1', synopsis: "awk 'PATRON {ACCIONES}' [ARCHIVO]",
    description: 'Procesa texto por campos: imprime columnas ($1, $2...), filtra y calcula. Soporta patrones simples y $0.',
    options: [],
    examples: ["awk '{print $1}' /etc/passwd", "awk '$3 > 1000' /etc/passwd"],
    seeAlso: ['cut', 'grep'],
  },
  adduser: {
    name: 'adduser', section: '8', synopsis: 'adduser [OPCIONES] USUARIO',
    description: 'Alias amigable de useradd: crea el usuario con home y shell /bin/bash por defecto.',
    options: [
      { flag: '-m', desc: 'Crea el directorio home' },
      { flag: '-u/-g/-G/-d/-c/-s/-e', desc: 'Mismas opciones que useradd' },
    ],
    examples: ['adduser ana'],
    seeAlso: ['useradd', 'userdel'],
  },
  chsh: {
    name: 'chsh', section: '1', synopsis: 'chsh [OPCIONES] [USUARIO]',
    description: 'Cambia la shell de inicio de un usuario (último campo de /etc/passwd).',
    options: [
      { flag: '-s SHELL', desc: 'Nueva shell (ej: /bin/sh)' },
      { flag: '-l', desc: 'Lista las shells válidas' },
    ],
    examples: ['chsh -s /bin/sh ana', 'chsh -l'],
    seeAlso: ['useradd', 'passwd'],
  },
  groupdel: {
    name: 'groupdel', section: '8', synopsis: 'groupdel GRUPO',
    description: 'Elimina un grupo de /etc/group. Falla si es el grupo primario de algún usuario.',
    options: [],
    examples: ['groupdel ventas'],
    seeAlso: ['groupadd', 'groupmod'],
  },
  newgrp: {
    name: 'newgrp', section: '1', synopsis: 'newgrp [GRUPO]',
    description: 'Cambia el grupo efectivo de la shell actual al GRUPO indicado (debe pertenecer a él).',
    options: [],
    examples: ['newgrp curso'],
    seeAlso: ['groups', 'id', 'usermod'],
  },
  groups: {
    name: 'groups', section: '1', synopsis: 'groups [USUARIO]',
    description: 'Muestra los grupos a los que pertenece el usuario (primario y secundarios).',
    options: [],
    examples: ['groups usuario', 'groups ana'],
    seeAlso: ['id', 'newgrp'],
  },
  id: {
    name: 'id', section: '1', synopsis: 'id [USUARIO]',
    description: 'Muestra uid, gid y grupos del usuario.',
    options: [],
    examples: ['id', 'id usuario'],
    seeAlso: ['groups', 'whoami'],
  },
  passwd: {
    name: 'passwd', section: '1', synopsis: 'passwd [USUARIO]',
    description: 'Cambia la contraseña del usuario (o del indicado). En este simulador actualiza /etc/shadow con un hash simulado.',
    options: [],
    examples: ['passwd', 'passwd ana'],
    seeAlso: ['useradd', 'chsh'],
  },
  wall: {
    name: 'wall', section: '1', synopsis: 'wall MENSAJE',
    description: 'Envía un mensaje a todos los usuarios conectados (deja registro en el sistema).',
    options: [],
    examples: ['wall "Aviso importante"'],
    seeAlso: ['rwall', 'write', 'mail'],
  },
  rwall: {
    name: 'rwall', section: '1', synopsis: 'rwall MENSAJE',
    description: 'Como wall, pero pensado para broadcasting en red a todas las máquinas/usuarios.',
    options: [],
    examples: ['rwall "Mantenimiento a las 22hs"'],
    seeAlso: ['wall', 'write'],
  },
  write: {
    name: 'write', section: '1', synopsis: 'write USUARIO',
    description: 'Envía líneas a la terminal de otro usuario. Falla si está deshabilitado con mesg n.',
    options: [],
    examples: ['write usuario "hola"'],
    seeAlso: ['mesg', 'mail', 'wall'],
  },
  mesg: {
    name: 'mesg', section: '1', synopsis: 'mesg [y|n]',
    description: 'Permite (y) o bloquea (n) los mensajes write/wall hacia tu terminal. Sin argumentos muestra el estado.',
    options: [
      { flag: 'y', desc: 'Habilita los mensajes' },
      { flag: 'n', desc: 'Bloquea los mensajes' },
    ],
    examples: ['mesg n', 'mesg y', 'mesg'],
    seeAlso: ['write', 'wall'],
  },
  mail: {
    name: 'mail', section: '1', synopsis: 'mail [-s ASUNTO] DESTINATARIO',
    description: 'Envía correo al buzón local del destinatario. El cuerpo puede venir por stdin/< archivo.',
    options: [
      { flag: '-s ASUNTO', desc: 'Asunto (subject) del mensaje' },
    ],
    examples: ['mail -s "Aviso" ana < aviso.txt', 'mail ana'],
    seeAlso: ['wall', 'write'],
  },
  sync: {
    name: 'sync', section: '8', synopsis: 'sync',
    description: 'Fuerza el volcado de los buffers del sistema a disco. No imprime nada.',
    options: [],
    examples: ['sync'],
    seeAlso: ['df', 'du'],
  },
  fdisk: {
    name: 'fdisk', section: '8', synopsis: 'fdisk -l [DISCO]',
    description: 'Muestra la tabla de particiones de los discos (con -l).',
    options: [
      { flag: '-l', desc: 'Listar las particiones' },
    ],
    examples: ['fdisk -l', 'fdisk -l /dev/sdb'],
    seeAlso: ['mke2fs', 'mount'],
  },
  mke2fs: {
    name: 'mke2fs', section: '8', synopsis: 'mke2fs -t TIPO DISPOSITIVO',
    description: 'Crea un sistema de archivos (ext2/ext3/ext4) sobre un dispositivo o partición.',
    options: [
      { flag: '-t TIPO', desc: 'Tipo de sistema de archivos (ej: ext4)' },
    ],
    examples: ['mke2fs -t ext4 /dev/sdb1'],
    seeAlso: ['fdisk', 'mount', 'mkswap'],
  },
  lpr: {
    name: 'lpr', section: '1', synopsis: 'lpr [-P IMPRESORA] ARCHIVO',
    description: 'Envía un archivo a la cola de impresión (por defecto la impresora predeterminada).',
    options: [
      { flag: '-P IMPRESORA', desc: 'Impresora destino (ej: laser)' },
    ],
    examples: ['lpr -P laser informe.txt'],
    seeAlso: ['lpq', 'lprm', 'lpc'],
  },
  lpq: {
    name: 'lpq', section: '1', synopsis: 'lpq [-P IMPRESORA]',
    description: 'Muestra el estado de la cola de impresión y los trabajos en espera.',
    options: [
      { flag: '-P IMPRESORA', desc: 'Impresora a consultar' },
    ],
    examples: ['lpq', 'lpq -P laser'],
    seeAlso: ['lpr', 'lprm'],
  },
  lprm: {
    name: 'lprm', section: '1', synopsis: 'lprm [TRABAJO|-]',
    description: 'Cancela un trabajo de impresión por número de id, o toda la cola con -.',
    options: [
      { flag: '-', desc: 'Cancela todos los trabajos' },
    ],
    examples: ['lprm 1', 'lprm -'],
    seeAlso: ['lpq', 'lpr'],
  },
  lpc: {
    name: 'lpc', section: '8', synopsis: 'lpc [COMANDO]',
    description: 'Control de impresoras: status, start, stop, restart sobre la cola.',
    options: [],
    examples: ['lpc status', 'lpc restart laser'],
    seeAlso: ['lpr', 'lpq', 'lpstat'],
  },
  lpstat: {
    name: 'lpstat', section: '1', synopsis: 'lpstat [OPCIONES]',
    description: 'Muestra impresoras, trabajos y estado del servicio de impresión.',
    options: [
      { flag: '-p', desc: 'Lista las impresoras' },
      { flag: '-o', desc: 'Lista los trabajos en cola' },
    ],
    examples: ['lpstat -p', 'lpstat -o'],
    seeAlso: ['lpr', 'lpq'],
  },
  atq: {
    name: 'atq', section: '1', synopsis: 'atq',
    description: 'Lista los trabajos pendientes programados con at (id, hora y letra de cola).',
    options: [],
    examples: ['atq'],
    seeAlso: ['at', 'atrm'],
  },
  atrm: {
    name: 'atrm', section: '1', synopsis: 'atrm ID',
    description: 'Elimina un trabajo pendiente de la cola de at por su número de id.',
    options: [],
    examples: ['atrm 3'],
    seeAlso: ['at', 'atq'],
  },
  swapoff: {
    name: 'swapoff', section: '8', synopsis: 'swapoff DISPOSITIVO',
    description: 'Desactiva un área de swap previamente activada con swapon.',
    options: [],
    examples: ['swapoff filesw'],
    seeAlso: ['swapon', 'mkswap'],
  },
  umask: {
    name: 'umask', section: '1', synopsis: 'umask [MODO]',
    description: 'Muestra (sin argumentos) o fija la máscara de permisos de los archivos nuevos. La máscara se resta a 666/777.',
    options: [
      { flag: '022', desc: 'Por defecto: archivos 644, directorios 755' },
      { flag: '027', desc: 'Sin permisos para otros: archivos 640' },
      { flag: '077', desc: 'Solo para el dueño: archivos 600' },
    ],
    examples: ['umask', 'umask 027 && touch privado.txt'],
    seeAlso: ['chmod', 'lsattr', 'chattr'],
  },
  lsattr: {
    name: 'lsattr', section: '1', synopsis: 'lsattr [OPCIONES] ARCHIVO...',
    description: 'Muestra los atributos extendidos (chattr) de archivos: i=inmutable, a=solo-append, e=extents.',
    options: [
      { flag: '-d', desc: 'Muestra también directorios de la ruta' },
      { flag: '-R', desc: 'Recursivo' },
    ],
    examples: ['lsattr notas.txt', 'lsattr -d dir'],
    seeAlso: ['chattr', 'umask'],
  },
  chattr: {
    name: 'chattr', section: '1', synopsis: 'chattr [OPCIONES] [+/-]ATRIBUTOS ARCHIVO...',
    description: 'Modifica atributos extendidos: +i inmutable (sin borrar ni modificar), +a solo-append (solo se agrega con >>).',
    options: [
      { flag: '+i / -i', desc: 'Activa/desactiva inmutable: rm y la modificación fallan' },
      { flag: '+a / -a', desc: 'Activa/desactiva solo-append: > falla, >> funciona' },
      { flag: '-R', desc: 'Recursivo sobre directorios' },
    ],
    examples: ['chattr +i importante.txt', 'chattr +a log.txt && echo "linea" >> log.txt', 'chattr -i importante.txt'],
    seeAlso: ['lsattr', 'chmod'],
  },
  who: {
    name: 'who', section: '1', synopsis: 'who [-q] [USUARIO]',
    description: 'Muestra quién está conectado al sistema (usuario, terminal y hora de inicio).',
    options: [
      { flag: '-q', desc: 'Formato rápido: solo nombres y cantidad' },
    ],
    examples: ['who', 'who -q'],
    seeAlso: ['finger', 'whoami', 'uptime'],
  },
  finger: {
    name: 'finger', section: '1', synopsis: 'finger [USUARIO]',
    description: 'Muestra información detallada de un usuario: home, shell, último acceso y actividad.',
    options: [],
    examples: ['finger usuario', 'finger root'],
    seeAlso: ['who', 'id'],
  },
  logout: {
    name: 'logout', section: '1', synopsis: 'logout',
    description: 'Cierra la sesión actual del usuario.',
    options: [],
    examples: ['logout'],
    seeAlso: ['login', 'who', 'exit'],
  },
  login: {
    name: 'login', section: '1', synopsis: 'login [USUARIO]',
    description: 'Inicia sesión en el sistema (equivalente a la pantalla de acceso).',
    options: [],
    examples: ['login', 'login root'],
    seeAlso: ['logout', 'who'],
  },
  man: {
    name: 'man', section: '1', synopsis: 'man [COMANDO]',
    description: 'Muestra el manual de un comando. Sin argumentos lista todos los comandos disponibles.',
    options: [],
    examples: ['man', 'man ls', 'man grep'],
    seeAlso: ['whoami', 'help'],
  },
  true: {
    name: 'true', section: '1', synopsis: 'true',
    description: 'No hace nada y devuelve éxito (0). Se usa como base de &&, if y while: while true; do ...; done',
    options: [],
    examples: ['true && echo ok', 'true'],
    seeAlso: ['false', 'test'],
  },
  false: {
    name: 'false', section: '1', synopsis: 'false',
    description: 'No hace nada y devuelve fracaso (1). Útil para probar el else de un if o juntar con ||.',
    options: [],
    examples: ['false || echo falló', 'false'],
    seeAlso: ['true', 'test'],
  },
  yes: {
    name: 'yes', section: '1', synopsis: 'yes [TEXTO]',
    description: 'Imprime TEXTO una y otra vez sin parar (muy usado en pipes: yes | head). En el simulador la salida está acotada a algunas líneas para no inundar la terminal.',
    options: [],
    examples: ['yes', 'yes hola | head -3'],
    seeAlso: ['echo', 'seq'],
  },
  basename: {
    name: 'basename', section: '1', synopsis: 'basename NOMBRE [SUFIJO]',
    description: 'Muestra la última componente de una ruta, sin el directorio. Con SUFIJO, también lo quita del final si está presente. Es solo texto: no toca el sistema de archivos.',
    options: [
      { flag: '-a', desc: 'Procesa varios NOMBRE (uno por argumento)' },
      { flag: '-s SUFIJO', desc: 'Quita SUFIJO del final si está presente' },
      { flag: '-z', desc: 'Termina cada resultado con NUL en vez de salto de línea' },
    ],
    examples: ['basename /home/usuario/notas.txt', 'basename notas.txt .txt', 'basename -a /a/b.txt /c/d.txt'],
    seeAlso: ['dirname', 'realpath'],
  },
  dirname: {
    name: 'dirname', section: '1', synopsis: 'dirname NOMBRE...',
    description: 'Muestra todas las componentes menos la última de cada ruta (el directorio contenedor). Sin barra devuelve ".". Es solo texto: no toca el sistema de archivos.',
    options: [
      { flag: '-z', desc: 'Termina cada resultado con NUL en vez de salto de línea' },
    ],
    examples: ['dirname /home/usuario/notas.txt', 'dirname notas.txt', 'dirname /'],
    seeAlso: ['basename', 'realpath'],
  },
  seq: {
    name: 'seq', section: '1', synopsis: 'seq [PRIMERO [INCREMENTO]] ÚLTIMO',
    description: 'Imprime una secuencia de números, uno por línea. Sin INCREMENTO usa 1 (o -1 si PRIMERO > ÚLTIMO). Ideal para generar listas en for y pipes.',
    options: [
      { flag: '-w', desc: 'Rellena con ceros a la izquierda con el ancho del extremo más ancho' },
      { flag: '-s SEP', desc: 'Separador entre números (por defecto salto de línea)' },
      { flag: '-f FORMATO', desc: 'Formato printf de un número: %g, %e, %f, %d... (ej: -f %03g)' },
    ],
    examples: ['seq 5', 'seq 2 2 10', 'seq 10 -2 1', 'seq -w 8 10', 'seq -s " " 1 3'],
    seeAlso: ['yes', 'printf'],
  },
  printenv: {
    name: 'printenv', section: '1', synopsis: 'printenv [VAR...]',
    description: 'Sin argumentos muestra todas las variables de entorno (equivalente a env). Con nombres de variables muestra solo sus valores; si alguna no existe, sale con error 1.',
    options: [
      { flag: '-0', desc: 'Termina cada entrada con NUL en vez de salto de línea' },
    ],
    examples: ['printenv HOME', 'printenv USER PATH', 'printenv'],
    seeAlso: ['env', 'export'],
  },
  tac: {
    name: 'tac', section: '1', synopsis: 'tac [OPCIONES] [ARCHIVO]...',
    description: 'Concatena archivos e imprime las líneas en orden inverso (cat al revés). Sin archivo lee de stdin.',
    options: [
      { flag: '-s SEP', desc: 'Usa SEP como separador de registros en vez del salto de línea' },
    ],
    examples: ['tac archivo.txt', 'cat archivo | tac', 'tac -s , datos.csv'],
    seeAlso: ['cat', 'rev', 'tail'],
  },
  rev: {
    name: 'rev', section: '1', synopsis: 'rev [ARCHIVO]...',
    description: 'Invierte los caracteres de cada línea (útil para archivos de texto con columnas a la derecha). Sin archivo lee de stdin.',
    options: [],
    examples: ['rev archivo.txt', 'echo hola | rev'],
    seeAlso: ['tac', 'cat'],
  },
  nl: {
    name: 'nl', section: '1', synopsis: 'nl [OPCIONES] [ARCHIVO]...',
    description: 'Numera las líneas de la entrada. Por defecto numera solo las líneas no vacías, a la derecha, en un campo de 6 caracteres seguido de un tab.',
    options: [
      { flag: '-b TIPO', desc: 'a = todas, t = solo no vacías (default), n = ninguna' },
      { flag: '-n FORMATO', desc: 'ln (izquierda), rn (derecha sin ceros, default), rz (derecha con ceros)' },
      { flag: '-w N', desc: 'Ancho del campo numérico (default 6)' },
      { flag: '-s SEP', desc: 'Separador tras el número (default tab)' },
      { flag: '-v N', desc: 'Número de la primera línea (default 1)' },
    ],
    examples: ['nl archivo.txt', 'nl -b a archivo.txt', 'nl -w 3 -s ". " archivo.txt'],
    seeAlso: ['cat', 'wc'],
  },
  hostname: {
    name: 'hostname', section: '1', synopsis: 'hostname [-s|-f|-d] [NOMBRE]',
    description: 'Muestra el nombre del host (sopractica). Con un NOMBRE lo cambia, pero solo root puede hacerlo (sudo hostname nuevo).',
    options: [
      { flag: '-s', desc: 'Nombre corto (sin dominio)' },
      { flag: '-f', desc: 'Nombre completo (FQDN)' },
      { flag: '-d', desc: 'Solo el dominio (vacío si el nombre no tiene puntos)' },
    ],
    examples: ['hostname', 'hostname -s', 'sudo hostname servidor1'],
    seeAlso: ['uname', 'whoami'],
  },
  uname: {
    name: 'uname', section: '1', synopsis: 'uname [OPCIONES]',
    description: 'Muestra información del sistema. Sin opciones imprime solo el nombre del kernel (Linux). -a muestra todo: kernel, host, release, versión, máquina y sistema operativo.',
    options: [
      { flag: '-a', desc: 'Todo: -s -n -r -v -m -p -i -o' },
      { flag: '-s', desc: 'Nombre del kernel (Linux)' },
      { flag: '-n', desc: 'Nombre del host' },
      { flag: '-r', desc: 'Release del kernel' },
      { flag: '-v', desc: 'Versión del kernel' },
      { flag: '-m / -p / -i', desc: 'Máquina / procesador / plataforma (x86_64)' },
      { flag: '-o', desc: 'Sistema operativo (GNU/Linux)' },
    ],
    examples: ['uname', 'uname -a', 'uname -mn'],
    seeAlso: ['hostname', 'lsblk'],
  },
  lsblk: {
    name: 'lsblk', section: '1', synopsis: 'lsblk [OPCIONES] [DISPOSITIVO]',
    description: 'Lista los dispositivos de bloque (discos y particiones) con tamaño, tipo y punto de montaje, derivado de los montajes actuales de la sesión.',
    options: [
      { flag: '-f', desc: 'Incluye FSTYPE, FSVER, etiqueta, UUID y espacio disponible' },
      { flag: '-l', desc: 'Formato lista (sin el árbol de particiones)' },
      { flag: '-d', desc: 'Solo discos, sin particiones' },
      { flag: '-p', desc: 'Nombres completos (/dev/sda1)' },
      { flag: '-b', desc: 'Tamaño en bytes' },
    ],
    examples: ['lsblk', 'lsblk -f', 'lsblk -p /dev/sdc'],
    seeAlso: ['fdisk', 'df', 'mount'],
  },
  last: {
    name: 'last', section: '1', synopsis: 'last [-n N] [USUARIO...]',
    description: 'Muestra las sesiones recientes registradas en wtmp (usuario, terminal, host y horario). Las sesiones actuales figuran como todavía activas.',
    options: [
      { flag: '-n N', desc: 'Mostrar como máximo N entradas' },
    ],
    examples: ['last', 'last -n 1', 'last usuario'],
    seeAlso: ['who', 'w', 'finger'],
  },
  md5sum: {
    name: 'md5sum', section: '1', synopsis: 'md5sum [OPCIONES] [ARCHIVO]...',
    description: 'Calcula la huella MD5 (32 hex) de archivos o de stdin (con - o sin archivo en un pipe). Sirve para verificar integridad: dos archivos iguales tienen el mismo hash. Con -c verifica sumas guardadas.',
    options: [
      { flag: '-b', desc: 'Modo binario: marca el archivo con * tras el hash' },
      { flag: '-t', desc: 'Modo texto (es el default)' },
      { flag: '--tag', desc: 'Formato BSD: MD5 (archivo) = hash' },
      { flag: '-c ARCHIVO', desc: 'Verifica las sumas listadas en ARCHIVO (o stdin): OK / FAILED' },
      { flag: '-z', desc: 'Termina cada línea con NUL' },
    ],
    examples: ['md5sum archivo.iso', 'md5sum -b archivo.iso', 'cat archivo | md5sum', 'md5sum -c sumas.txt'],
    seeAlso: ['sha256sum', 'cmp', 'diff'],
  },
  sha256sum: {
    name: 'sha256sum', section: '1', synopsis: 'sha256sum [OPCIONES] [ARCHIVO]...',
    description: 'Igual que md5sum pero con SHA-256 (64 hex), el hash estándar actual para verificar descargas e integridad. Con -c verifica sumas guardadas.',
    options: [
      { flag: '-b', desc: 'Modo binario: marca el archivo con * tras el hash' },
      { flag: '-t', desc: 'Modo texto (es el default)' },
      { flag: '--tag', desc: 'Formato BSD: SHA256 (archivo) = hash' },
      { flag: '-c ARCHIVO', desc: 'Verifica las sumas listadas en ARCHIVO (o stdin): OK / FAILED' },
      { flag: '-z', desc: 'Termina cada línea con NUL' },
    ],
    examples: ['sha256sum archivo.iso', 'sha256sum -c sumas256.txt'],
    seeAlso: ['md5sum', 'cmp', 'diff'],
  },
  pgrep: {
    name: 'pgrep', section: '1', synopsis: 'pgrep [OPCIONES] [PATRÓN]',
    description: 'Busca procesos por patrón (regex) contra el nombre del programa; con -f contra la línea de comando completa. Imprime los PID que coinciden; sale 1 si no hay ninguno.',
    options: [
      { flag: '-f', desc: 'Comparar contra la línea de comando completa' },
      { flag: '-i', desc: 'Ignorar mayúsculas/minúsculas' },
      { flag: '-x', desc: 'El patrón debe coincidir exactamente con todo el nombre' },
      { flag: '-l', desc: 'Listar también el nombre (PID nombre)' },
      { flag: '-a', desc: 'Listar también la línea de comando completa' },
      { flag: '-n / -o', desc: 'Solo el PID más nuevo / más viejo' },
      { flag: '-c', desc: 'Solo contar coincidencias' },
      { flag: '-u USUARIO', desc: 'Solo procesos de ese usuario (UID o nombre)' },
    ],
    examples: ['pgrep sshd', 'pgrep -f "find /"', 'pgrep -u root', 'pgrep -c bash'],
    seeAlso: ['pkill', 'ps', 'kill'],
  },
  pkill: {
    name: 'pkill', section: '1', synopsis: 'pkill [-SEÑAL] [OPCIONES] PATRÓN',
    description: 'Envía una señal a los procesos cuyo nombre coincide con el PATRÓN (regex; -f usa la línea completa). Sin señal usa SIGTERM (15). Sale 1 si no encuentra ninguno. No mata al PID 1.',
    options: [
      { flag: '-9 / -15 / --signal=N', desc: 'Señal a enviar (default 15 = SIGTERM)' },
      { flag: '-f', desc: 'Comparar contra la línea de comando completa' },
      { flag: '-i', desc: 'Ignorar mayúsculas/minúsculas' },
      { flag: '-x', desc: 'Coincidencia exacta con todo el nombre' },
      { flag: '-n / -o', desc: 'Solo el proceso más nuevo / más viejo' },
      { flag: '-u USUARIO', desc: 'Solo procesos de ese usuario' },
    ],
    examples: ['pkill -9 sleep', 'pkill sshd', 'pkill -f "find /"'],
    seeAlso: ['pgrep', 'kill', 'ps'],
  },
  help: {
    name: 'help', section: '1', synopsis: 'help [COMANDO]',
    description: 'Muestra la misma ayuda que man: sin argumentos lista todos los comandos; con un comando muestra su manual.',
    options: [],
    examples: ['help', 'help ls', 'help grep'],
    seeAlso: ['man'],
  },
};

const generalHelp = `
COMANDOS DISPONIBLES

U2 - Inicio, cierre y sesión:
  shutdown, logout, login, who, finger, exit

Navegación y listado:
  cd, pwd, ls, find, which

Archivos, directorios y enlaces:
  touch, mkdir, cp, mv, rm, rmdir, ln, realpath, stat, file, tree, basename, dirname

Visualización:
  cat, head, tail, less, more, wc

Filtros y procesamiento:
  grep, egrep, fgrep, sort, uniq, cut, tr, tee, echo, printf, awk, sed, xargs, test, [
  tac, rev, nl, seq, md5sum, sha256sum, cmp, diff

Comparación de archivos:
  diff, cmp

Seguridad, permisos y usuarios:
  chmod, chown, chgrp, umask, lsattr, chattr, passwd
  useradd, adduser, userdel, usermod, chsh
  groupadd, groupmod, groupdel, groups, newgrp, id

Sistema:
  whoami, date, cal, clear, history, uptime, w, dmesg, systemctl, journalctl
  hostname, uname, lsblk, last, printenv, true, false, yes

Compresión, empaquetado y división:
  tar, gzip, gunzip, zcat, compress, uncompress, zip, unzip, split

Discos, memoria e impresión:
  df, du, free, mount, umount, fdisk, mke2fs, quota, sync
  lpr, lpq, lprm, lpc, lpstat

Procesos:
  ps, kill, top, nice, renice, jobs, bg, fg, sleep, pstree, ss, pgrep, pkill

Planificación temporal:
  at, atq, atrm, batch, cron, crontab

Monitoreo y swap:
  vmstat, dd, mkswap, swapon, swapoff

Comunicación:
  wall, rwall, write, mesg, mail

Editores:
  vi, vim, nano, gedit

Shell y variables:
  bash, sh, source, ., env, export, set, read, alias, unalias, man, help

Usá "man <comando>" o "help <comando>" para ver el manual de un comando específico.
`;

export const man: CommandHandler = {
  name: 'man',
  aliases: ['?explica', '?'],
  execute: (args) => {
    const topic = args[0];
    if (!topic) {
      return { stdout: generalHelp, stderr: '', exitCode: 0 };
    }
    const page = manPages[topic];
    if (!page) {
      return { stdout: `No hay entrada manual para "${topic}".\n`, stderr: '', exitCode: 0 };
    }
    let output = `${page.name}(${page.section})\t\tManual del usuario\n\n`;
    output += `NOMBRE\n\t${page.name} - ${page.description.split('\n')[0]}\n\n`;
    output += `SINOPSIS\n\t${page.synopsis}\n\n`;
    output += `DESCRIPCIÓN\n\t${page.description}\n\n`;
    if (page.options.length > 0) {
      output += `OPCIONES\n`;
      for (const opt of page.options) {
        output += `\t${opt.flag}\n\t\t${opt.desc}\n`;
      }
      output += '\n';
    }
    if (page.examples.length > 0) {
      output += `EJEMPLOS\n`;
      for (const ex of page.examples) {
        output += `\t${ex}\n`;
      }
      output += '\n';
    }
    if (page.seeAlso && page.seeAlso.length > 0) {
      output += `VER TAMBIÉN\n\t${page.seeAlso.join(', ')}\n\n`;
    }
    return { stdout: output, stderr: '', exitCode: 0 };
  },
};

/** Salida de `help` / `help <comando>` reusing the man pages. Returns null if not a help command. */
export function helpTextFor(rawCommand: string): string | null {
  const cmd = rawCommand.trim();
  if (cmd !== 'help' && !cmd.startsWith('help ') && !cmd.startsWith('help\t')) return null;
  const topic = cmd.slice(4).trim().split(/\s+/).filter(Boolean)[0];
  const result = man.execute(topic ? [topic] : [], []);
  if (!topic) {
    return `${result.stdout}\nUtilidades de la terminal: help, reset, resetfs\nUsá "help <comando>" para ver el manual de un comando.\n`;
  }
  return result.stdout;
}

export const helpCmd: CommandHandler = {
  name: 'help',
  execute: (args) => {
    const out = helpTextFor(args.length > 0 ? `help ${args[0]}` : 'help');
    return { stdout: out ?? generalHelp, stderr: '', exitCode: 0 };
  },
};
