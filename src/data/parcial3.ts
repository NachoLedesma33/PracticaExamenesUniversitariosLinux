import type { Challenge } from '../types';
import type { StoreType } from '../store/useTerminalStore';
import { fileExists, sameInode, allOf } from '../utils/validators';

const HOME = '/home/usuario';

function goHome(s: StoreType) { s.setCwd(HOME); }

export const PARCIAL_3_CHALLENGES: Challenge[] = [

  // ============ SISTEMAS DE ARCHIVOS ============

  {
    id: 'p3-01', category: 'PARCIAL 3 - Sistemas de Archivos',
    instruction: 'Obtener un informe sobre el espacio de disco asignado por cada sistema de archivos.',
    hint: 'df (disk free)',
    solutionHint: 'df',
    initialState: goHome, validationType: 'command', expectedCommandRegex: /^df(\s|\||$)/, commands: ['df'], difficulty: 'fácil',
  },
  {
    id: 'p3-02', category: 'PARCIAL 3 - Sistemas de Archivos',
    instruction: 'Obtener un informe sobre el espacio de disco utilizado por cada archivo de un usuario "alumno20" ordenada en forma inversa.',
    hint: 'du con sort -k1nr',
    solutionHint: 'du /home/alumno20 | sort -k1nr',
    initialState: goHome, validationType: 'command', expectedCommandRegex: /du.*sort.*-k1nr/, commands: ['du', 'sort'], difficulty: 'medio',
  },
  {
    id: 'p3-03', category: 'PARCIAL 3 - Sistemas de Archivos',
    instruction: '¿Cuál comando nos permite obtener un informe sobre sistemas de archivos montados? ¿De qué archivo obtiene la información dicho comando?',
    hint: 'mount, /etc/mtab',
    solutionHint: 'El comando mount permite obtener un informe sobre sistemas de archivos montados. Dicho comando extrae la información del archivo /etc/mtab.',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /mount.*mtab|mount.*\/etc\/mtab/i, commands: ['mount'], difficulty: 'medio',
  },
  {
    id: 'p3-04', category: 'PARCIAL 3 - Shell Scripting',
    instruction: 'Escribir un programa que permita obtener un listado en formato extendido de los dos últimos archivos ordinarios con permiso de escritura para el grupo que hay en n directorios.',
    hint: 'Bucles anidados con until, grep \'^-\', tail -2',
    solutionHint: '#!/bin/bash\ncaning=0\necho -n "Ingrese la cantidad de directorios: "\nread cantot\nuntil [ $caning -eq $cantot ]\ndo\n    echo -n "Ingrese directorio: "\n    read vardir\n    if [ -d "$vardir" ]\n    then\n        caning=`expr $caning + 1`\n        ls -l "$vardir" | grep \'^-....w\' | tail -2\n    else\n        echo "El archivo no es directorio o no existe"\n    fi\ndone',
    executionCommand: './script.sh',
    initialState: (s) => { goHome(s); s.removeNode('/home/usuario/datos04'); s.createDir('/home/usuario/datos04'); s.createFile('/home/usuario/datos04/a.txt','a\n'); s.createFile('/home/usuario/datos04/b.txt','b\n'); s.createFile('/home/usuario/datos04/c.txt','c\n'); s.createFile('/home/usuario/datos04/nog.txt','n\n'); for (const n of ['a.txt','b.txt','c.txt']) { const f=s.getNode(`/home/usuario/datos04/${n}`); if(f) s.setNode(`/home/usuario/datos04/${n}`,{...f,permissions:{...f.permissions,mode:'rw-rw-r--'}}); } const ng=s.getNode('/home/usuario/datos04/nog.txt'); if(ng) s.setNode('/home/usuario/datos04/nog.txt',{...ng,permissions:{...ng.permissions,mode:'rw-r--r--'}}); },
    validationType: 'script', scriptInput: ['1','datos04'], expectedStdout: ['b.txt','c.txt'], commands: ['ls','grep','tail'], difficulty: 'difícil',
  },
  {
    id: 'p3-05', category: 'PARCIAL 3 - Variables de Entorno',
    instruction: 'Visualizar un listado de las primeras cuatro variables de entorno.',
    hint: 'env | head -4',
    solutionHint: 'env | head -4',
    initialState: goHome, validationType: 'command', expectedCommandRegex: /env\|head\s*-4|env\s*\|\s*head\s+-4/, commands: ['env', 'head'], difficulty: 'fácil',
  },
  {
    id: 'p3-06', category: 'PARCIAL 3 - Variables de Entorno',
    instruction: 'Visualizar un listado de las variables locales y de las variables de entorno. Explicar la diferencia entre ambas y cómo convertir una local en entorno.',
    hint: 'set, export',
    solutionHint: 'set. Las variables locales solo son reconocidas durante la sesión de trabajo actual y no en sesiones posteriores, ni si cambiamos de shell. Las variables de entorno son reconocidas en cualquier sesión y shell. Para transformar una local en entorno: export nombredelavariable.',
    executionCommand: 'set\nenv\nMI_VAR="Hola mundo"\nexport MI_VAR',
    expectedOutput: '$ set\n( lista todas las variables LOCALES y DE ENTORNO de la shell actual )\n\n$ env\n( lista solo las variables DE ENTORNO )\n\n$ MI_VAR="Hola mundo"\nCrea una variable LOCAL (solo visible en esta shell).\n\n$ export MI_VAR\nConvierte MI_VAR en variable de ENTORNO.\n(ahora es visible para procesos hijo y otras shells)\n\nDiferencia:\n  Local: solo existe en la shell actual. Al cerrar la sesión se pierde.\n  Entorno: se hereda a procesos hijo y shells hijas.\n  Para convertir: export NOMBRE_VARIABLE.',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /set.*export.*local.*entorno|variables.*local.*export/i, commands: ['set', 'env', 'export'], difficulty: 'medio',
  },
  {
    id: 'p3-07', category: 'PARCIAL 3 - Sistemas de Archivos',
    instruction: '¿En qué consiste el montaje de un dispositivo?',
    hint: 'Incorporar un dispositivo al sistema de archivos',
    solutionHint: 'El montaje permite incorporar un dispositivo a un sistema de archivos LINUX, de esta forma es posible acceder a los archivos almacenados en el dispositivo a través de un directorio que se denomina Punto de Montaje, que es la raíz del sistema de archivos asociado al dispositivo. El montaje equivale a crear un acceso desde un directorio hacia los archivos que contiene el dispositivo.',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /montaje.*dispositivo.*punto.*montaje|incorporar.*dispositivo/i, commands: ['mount'], difficulty: 'medio',
  },
  {
    id: 'p3-08', category: 'PARCIAL 3 - Sistemas de Archivos',
    instruction: '¿Qué es el punto de montaje de un dispositivo?',
    hint: 'Directorio raíz del dispositivo montado',
    solutionHint: 'El punto de montaje es el directorio desde el cual accedemos a los archivos que hay en un dispositivo. Es la raíz del sistema de archivos del dispositivo. Al crear el punto de montaje generamos un acceso hacia los archivos que hay en el dispositivo.',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /punto.*montaje.*directorio.*accedemos|directorio.*raíz.*dispositivo/i, commands: ['mount'], difficulty: 'fácil',
  },
  {
    id: 'p3-09', category: 'PARCIAL 3 - Sistemas de Archivos',
    instruction: '¿De qué manera puede efectuarse el montaje de un dispositivo cuando se encuentra incluido en el archivo /etc/fstab?',
    hint: 'mount dispositivo o mount punto_montaje',
    solutionHint: 'mount /dev/nombre_de_dispositivo o bien: mount punto_de_montaje',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /mount.*\/dev\/|mount.*punto.*montaje/i, commands: ['mount'], difficulty: 'medio',
  },
  {
    id: 'p3-10', category: 'PARCIAL 3 - Sistemas de Archivos',
    instruction: '¿Qué información contiene el archivo /etc/fstab? Describa los campos que observa.',
    hint: '6 campos: dispositivo, punto montaje, tipo, opciones, dump, fsck',
    solutionHint: 'Contiene información sobre los sistemas de archivos instalados. 1er campo: archivo que representa al dispositivo. 2do: punto de montaje. 3ro: tipo de sistema de archivos. 4to: opciones. 5to: dump (1=ejecutar dump, 0=no). 6to: fsck (1=revisar, 0=no).',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /fstab.*6.*campos|dispositivo.*punto.*tipo.*opciones.*dump.*fsck/i, commands: [], difficulty: 'difícil',
  },
  {
    id: 'p3-11', category: 'PARCIAL 3 - Sistemas de Archivos',
    instruction: '¿Qué información muestra el comando mount y de qué archivo la obtiene?',
    hint: 'Dispositivos montados, desde mtab',
    solutionHint: 'El comando mount muestra información sobre los dispositivos que están montados y la obtiene del archivo /etc/mtab.',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /mount.*dispositivos.*montados.*mtab/i, commands: ['mount'], difficulty: 'fácil',
  },
  {
    id: 'p3-12', category: 'PARCIAL 3 - Usuarios y Grupos',
    instruction: 'Describir la información contenida en el archivo /etc/passwd.',
    hint: '7 campos separados por :',
    solutionHint: 'Contiene información de los usuarios. 1er campo: nombre de usuario. 2do: palabra clave encriptada. 3ro: número de usuario (UID). 4to: número del grupo (GID). 5to: comentarios. 6to: directorio de login (home). 7mo: tipo de intérprete de comandos (shell).',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /passwd.*7.*campos.*usuario.*UID.*GID.*home.*shell/i, commands: [], difficulty: 'medio',
  },
  {
    id: 'p3-13', category: 'PARCIAL 3 - Sistemas de Archivos',
    instruction: '¿Qué precaución debe tenerse antes de realizar el desmontaje de un dispositivo? ¿Por qué?',
    hint: 'No estar en el punto de montaje ni tener archivos abiertos.',
    solutionHint: 'No debemos desmontar un dispositivo si estamos trabajando sobre él, es decir si el directorio actual es el Punto de Montaje asociado a dicho dispositivo. Tampoco debemos desmontar si hay archivos abiertos.',
    executionCommand: 'umount /media/KINGSTON',
    expectedOutput: '$ umount /media/KINGSTON\numount: device is busy\n(Error si hay archivos abiertos o el directorio actual es /media/KINGSTON)\n\nPrimero debe:\n1. Salir del directorio: cd /\n2. Cerrar archivos abiertos en ese dispositivo.\n3. Luego: umount /media/KINGSTON\n\nSi aún así falla: umount -l /media/KINGSTON (desmontaje forzado diferido).',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /no.*desmontar.*punto.*montaje|archivos.*abiertos/i, commands: ['umount'], difficulty: 'medio',
  },
  {
    id: 'p3-14', category: 'PARCIAL 3 - Usuarios y Grupos',
    instruction: 'Crear el usuario "usuario20" asignándole el número 710 e incorporándolo al grupo "gru50".',
    hint: 'useradd -u -g',
    solutionHint: 'useradd -u 710 -g gru50 usuario20',
    executionCommand: 'useradd -u 710 -g gru50 usuario20',
    expectedOutput: 'Crea el usuario "usuario20" con:\n  - UID (user ID): 710\n  - Grupo principal: gru50 (GID del grupo)\n  - Shell por defecto: /bin/bash\n  - Home: /home/usuario20\n\nVerificación:\n$ id usuario20\nuid=710(usuario20) gid=830(gru50) groups=830(gru50)\n\n$ grep usuario20 /etc/passwd\nusuario20:x:710:830::/home/usuario20:/bin/bash',
    initialState: goHome, validationType: 'command', expectedCommandRegex: /useradd\s+-u\s+710\s+-g\s+gru50/, commands: ['useradd'], difficulty: 'medio',
  },
  {
    id: 'p3-15', category: 'PARCIAL 3 - Usuarios y Grupos',
    instruction: 'Cambiar el nombre de "usuario20" por "pepe".',
    hint: 'usermod -l',
    solutionHint: 'usermod -l pepe usuario20',
    executionCommand: 'usermod -l pepe usuario20',
    expectedOutput: 'Cambia el nombre de login de usuario20 a pepe.\n\nVerificación:\n$ id pepe\nuid=710(pepe) gid=830(gru50)\n\n$ grep pepe /etc/passwd\npepe:x:710:830::/home/usuario20:/bin/bash\n\nNota: el home directory NO se renombra automáticamente con -l.\nPara cambiar también el home: usermod -d /home/pepe -m pepe',
    initialState: goHome, validationType: 'command', expectedCommandRegex: /usermod\s+-l\s+pepe/, commands: ['usermod'], difficulty: 'medio',
  },
  {
    id: 'p3-16', category: 'PARCIAL 3 - Usuarios y Grupos',
    instruction: 'Crear el usuario "usu40".',
    hint: 'useradd usu40',
    solutionHint: 'useradd usu40',
    executionCommand: 'useradd usu40',
    expectedOutput: 'Crea el usuario "usu40" con valores por defecto:\n  - UID: próximo disponible (ej: 1001)\n  - Grupo principal: usu40 (grupo propio)\n  - Home: /home/usu40\n  - Shell: /bin/bash\n\nVerificación:\n$ tail -1 /etc/passwd\nusu40:x:1001:1001::/home/usu40:/bin/bash',
    initialState: goHome, validationType: 'command', expectedCommandRegex: /useradd\s+usu40/, commands: ['useradd'], difficulty: 'fácil',
  },
  {
    id: 'p3-17', category: 'PARCIAL 3 - Usuarios y Grupos',
    instruction: 'Crear el grupo "alumnos" asignándole el número 830.',
    hint: 'groupadd -g',
    solutionHint: 'groupadd -g 830 alumnos',
    executionCommand: 'groupadd -g 830 alumnos',
    expectedOutput: 'Crea el grupo "alumnos" con GID 830.\n\nVerificación:\n$ grep alumnos /etc/group\nalumnos:x:830:\n\nLos usuarios pueden agregarse al grupo con:\n  usermod -aG alumnos nombre_usuario\n  (o editando /etc/group manualmente)',
    initialState: goHome, validationType: 'command', expectedCommandRegex: /groupadd\s+-g\s+830/, commands: ['groupadd'], difficulty: 'medio',
  },
  {
    id: 'p3-18', category: 'PARCIAL 3 - Usuarios y Grupos',
    instruction: 'Cambiarle el nombre a "alumnos" por "curso".',
    hint: 'groupmod -n',
    solutionHint: 'groupmod -n curso alumnos',
    executionCommand: 'groupmod -n curso alumnos',
    expectedOutput: 'Cambia el nombre del grupo "alumnos" a "curso".\nEl GID (830) se mantiene.\n\nVerificación:\n$ grep curso /etc/group\ncurso:x:830:\n\n$ grep alumnos /etc/group\n(ya no existe)\n\nLos usuarios que pertenecían a "alumnos" ahora están en "curso".',
    initialState: goHome, validationType: 'command', expectedCommandRegex: /groupmod\s+-n\s+curso/, commands: ['groupmod'], difficulty: 'medio',
  },
  {
    id: 'p3-19', category: 'PARCIAL 3 - Usuarios y Grupos',
    instruction: 'Eliminar el usuario "pepe" y previamente asignarle a "usu40" la propiedad de sus archivos.',
    hint: 'find -uid chown, luego userdel',
    solutionHint: 'find / -uid 710 -type f -exec chown usu40 {} ;\nuserdel pepe',
    executionCommand: 'find / -uid 710 -type f -exec chown usu40 {} ;\nuserdel pepe',
    expectedOutput: 'Paso 1: Buscar todos los archivos de pepe (UID 710) y reasignarlos a usu40:\n$ find / -uid 710 -type f -exec chown usu40 {} \\;\n(No hay salida si es exitoso)\n\nPaso 2: Eliminar al usuario pepe:\n$ userdel pepe\n(pepe es eliminado de /etc/passwd)\n\nVerificación:\n$ id pepe\nid: pepe: no such user\n\nPor qué este orden:\n1. Si se elimina el usuario primero, sus archivos quedan huérfanos (UID sin nombre).\n2. Es buena práctica reasignar los archivos a otro usuario antes de borrar.',
    initialState: (s) => { goHome(s); const pw = s.getNode('/etc/passwd'); if (pw?.content && !/^pepe:/m.test(pw.content)) s.setNode('/etc/passwd', { ...pw, content: pw.content.replace(/\n?$/, '\n') + 'pepe:x:710:710::/home/pepe:/bin/bash\nusu40:x:740:740::/home/usu40:/bin/bash\n' }); if (!s.getNode('/home/usuario/archivo_pepe.txt')) s.createFile('/home/usuario/archivo_pepe.txt', 'archivo de pepe\n'); const f = s.getNode('/home/usuario/archivo_pepe.txt'); if (f) s.setNode('/home/usuario/archivo_pepe.txt', { ...f, permissions: { ...f.permissions, owner: 'pepe' } }); }, validationType: 'state', validateState: (s) => { const pw = s.readFile('/etc/passwd') ?? ''; if (/^pepe:/m.test(pw)) return 'El usuario pepe aún existe en /etc/passwd.'; const f = s.getNode('/home/usuario/archivo_pepe.txt'); if (!f) return 'Falta el archivo de pepe (/home/usuario/archivo_pepe.txt).'; if (f.permissions?.owner !== 'usu40') return `El archivo de pepe no fue reasignado a usu40 (propietario: ${f.permissions?.owner}).`; return null; }, commands: ['find', 'chown', 'userdel'], difficulty: 'difícil',
  },
  {
    id: 'p3-20', category: 'PARCIAL 3 - Usuarios y Grupos',
    instruction: 'Cambiar al grupo "curso" los archivos "archi350" y "archi520".',
    hint: 'chgrp curso archi350 archi520',
    solutionHint: 'chgrp curso archi350 archi520',
    initialState: goHome, validationType: 'command', expectedCommandRegex: /chgrp\s+curso/, commands: ['chgrp'], difficulty: 'fácil',
  },
  {
    id: 'p3-21', category: 'PARCIAL 3 - Sistemas de Archivos',
    instruction: '¿Qué implica la opción user dentro del comando mount?',
    hint: 'Permite a cualquier usuario montar el dispositivo.',
    solutionHint: 'Si la opción user se encuentra activada, entonces cualquier usuario puede realizar el montaje del dispositivo.',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /user.*cualquier.*usuario.*montaje/i, commands: ['mount'], difficulty: 'medio',
  },
  {
    id: 'p3-22', category: 'PARCIAL 3 - Sistemas de Archivos',
    instruction: '¿Qué significado tiene la opción umask=0 que visualizamos para un dispositivo cuando ejecutamos el comando mount?',
    hint: 'Máscara de permisos denegados = 0 → todos los permisos',
    solutionHint: 'Indica que todos los usuarios tienen todos los permisos sobre el dispositivo montado. umask es una máscara de bits que representan permisos denegados; umask=0 significa que no se deniega ningún permiso.',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /umask.*todos.*permisos|umask.*0.*ningún.*denegado/i, commands: ['mount'], difficulty: 'difícil',
  },
  {
    id: 'p3-23', category: 'PARCIAL 3 - Sistemas de Archivos',
    instruction: '¿Qué tipo de sistema de archivos corresponde a una memoria USB?',
    hint: 'vfat (FAT32)',
    solutionHint: 'Le corresponde un sistema de archivos de tipo vfat.',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /vfat|fat32/i, commands: [], difficulty: 'fácil',
  },
  {
    id: 'p3-24', category: 'PARCIAL 3 - Usuarios y Grupos',
    instruction: 'Mostrar un listado que contenga sólo el nombre de usuario, el número de usuario y el número de grupo al cual pertenecen los usuarios del sistema.',
    hint: 'cut -d: -f1,3,4 /etc/passwd',
    solutionHint: 'cut -d: -f1,3,4 /etc/passwd',
    initialState: goHome, validationType: 'command', expectedCommandRegex: /cut\s+-d:\s+-f1,3,4\s+\/etc\/passwd/,
    commands: ['cut'], difficulty: 'medio',
  },
  {
    id: 'p3-25', category: 'PARCIAL 3 - Usuarios y Grupos',
    instruction: 'Mostrar un listado que contenga sólo el nombre de los grupos del sistema.',
    hint: 'cut -d: -f1 /etc/group',
    solutionHint: 'cut -d: -f1 /etc/group',
    initialState: goHome, validationType: 'command', expectedCommandRegex: /cut\s+-d:\s+-f1\s+\/etc\/group/,
    commands: ['cut'], difficulty: 'fácil',
  },
  {
    id: 'p3-26', category: 'PARCIAL 3 - Shell Scripting',
    instruction: 'Elaborar un shellscript para obtener un listado en formato extendido de los archivos ordinarios con permiso de lectura y ejecuci?n para el grupo y lectura para los otros que hay en n directorios.',
    hint: "Bucle while, grep '^-...r.xr..'",
    solutionHint: '#!/bin/bash\ncaning=0\necho -n "Ingrese la cantidad de directorios: "\nread cantot\nwhile [ $caning -lt $cantot ]\ndo\n    echo -n "Ingrese el directorio: "\n    read var10\n    if [ -d "$var10" ]\n    then\n        caning=`expr $caning + 1`\n        ls -l "$var10" | grep \'^-...r.xr..\'\n    else\n        echo "El archivo ingresado no existe o no es directorio"\n    fi\ndone',
    executionCommand: './script.sh',
    initialState: (s) => { goHome(s); s.removeNode('/home/usuario/datos26'); s.createDir('/home/usuario/datos26'); s.createFile('/home/usuario/datos26/ok26.txt', 'ok\n'); s.createFile('/home/usuario/datos26/no26.txt', 'no\n'); const a=s.getNode('/home/usuario/datos26/ok26.txt'); if(a) s.setNode('/home/usuario/datos26/ok26.txt',{...a,permissions:{...a.permissions,mode:'rwxr-xr--'}}); const b=s.getNode('/home/usuario/datos26/no26.txt'); if(b) s.setNode('/home/usuario/datos26/no26.txt',{...b,permissions:{...b.permissions,mode:'rw-------'}}); },
    validationType: 'script', scriptInput: ['1','datos26'], expectedStdout: ['ok26.txt'], commands: ['ls','grep'], difficulty: 'difícil',
  },
  {
    id: 'p3-27', category: 'PARCIAL 3 - Shell Scripting',
    instruction: 'Elaborar un shellscript que por cada archivo regular que hay en n directorios le agregue un listado en formato extendido de los archivos ordinarios que hay en el directorio actual y muestre el nuevo contenido.',
    hint: "Bucles until + for, ls -l | grep '^- ' >> archivo",
    solutionHint: '#!/bin/bash\ncaning=0\necho -n "Ingrese la cantidad de directorios: "\nread cantot\nuntil [ $caning -eq $cantot ]\ndo\n    echo -n "Ingrese directorio: "\n    read vardir\n    if [ -d "$vardir" ]\n    then\n        caning=`expr $caning + 1`\n        for i in `ls "$vardir"`\n        do\n            if [ -f "$vardir/$i" ]\n            then\n                ls -l | grep \'^-\' >> "$vardir/$i"\n                echo "El nuevo contenido del archivo $i es:"\n                more "$vardir/$i"\n            fi\n        done\n    else\n        echo "El archivo no es directorio o no existe"\n    fi\ndone',
    executionCommand: './script.sh',
    initialState: (s) => { goHome(s); s.removeNode('/home/usuario/datos27'); s.createDir('/home/usuario/datos27'); s.createFile('/home/usuario/datos27/reg27.txt', 'base27\n'); },
    validationType: 'script', scriptInput: ['1','datos27'], expectedStdout: ['El nuevo contenido del archivo reg27.txt es:'], validateState: (s) => { const c=s.readFile('/home/usuario/datos27/reg27.txt') ?? ''; if(!c.startsWith('base27\n')) return 'No se conserv? el contenido original de reg27.txt.'; return c.split('\n').filter(Boolean).length > 2 ? null : 'No se agreg? el listado de archivos ordinarios del directorio actual.'; }, commands: ['ls','grep','more'], difficulty: 'difícil',
  },
  {
    id: 'p3-28', category: 'PARCIAL 3 - Shell Scripting',
    instruction: 'Elaborar un shellscript que cuente la cantidad de subdirectorios que hay en n directorios. Si la cantidad es menor que cuatro que lo indique, de lo contrario que muestre los ?ltimos dos subdirectorios.',
    hint: "until + if, grep '^d' | wc -l, tail -2",
    solutionHint: '#!/bin/bash\ncaning=0\necho -n "Ingrese la cantidad de directorios: "\nread cantot\nuntil [ $caning -eq $cantot ]\ndo\n    echo -n "Ingrese directorio: "\n    read vardir\n    if [ -d "$vardir" ]\n    then\n        caning=`expr $caning + 1`\n        candir=`ls -l "$vardir" | grep \'^d\' | wc -l`\n        if [ $candir -lt 4 ]\n        then\n            echo "El directorio $vardir tiene menos de 4 subdirectorios"\n        else\n            ls -l "$vardir" | grep \'^d\' | tail -2\n        fi\n    else\n        echo "El archivo ingresado no es directorio"\n    fi\ndone',
    executionCommand: './script.sh',
    initialState: (s) => { goHome(s); s.removeNode('/home/usuario/datos28'); s.createDir('/home/usuario/datos28'); s.createDir('/home/usuario/datos28/a'); s.createDir('/home/usuario/datos28/b'); },
    validationType: 'script', scriptInput: ['1','datos28'], expectedStdout: ['El directorio datos28 tiene menos de 4 subdirectorios'], commands: ['ls','grep','wc','tail'], difficulty: 'difícil',
  },
  {
    id: 'p3-29', category: 'PARCIAL 3 - Shell Scripting',
    instruction: 'Elaborar un shellscript que, a cada archivo ordinario que hay en n directorios le cuente la cantidad de l?neas, y a cada subdirectorio que hay en dicho directorio que le cuente la cantidad de archivos de cualquier tipo que contiene.',
    hint: 'for + if -f (wc -l) / if -d (ls | wc -l)',
    solutionHint: '#!/bin/bash\ncaning=0\necho -n "Ingrese la cantidad de directorios: "\nread cantot\nuntil [ $caning -eq $cantot ]\ndo\n    echo -n "Ingrese directorio: "\n    read vardir\n    if [ -d "$vardir" ]\n    then\n        caning=`expr $caning + 1`\n        for i in `ls "$vardir"`\n        do\n            if [ -f "$vardir/$i" ]\n            then\n                canlin=`wc -l < "$vardir/$i"`\n                echo "El archivo $i tiene $canlin lineas"\n            elif [ -d "$vardir/$i" ]\n            then\n                canarc=`ls "$vardir/$i" | wc -l`\n                echo "El directorio $i tiene $canarc archivos"\n            fi\n        done\n    else\n        echo "El archivo ingresado no es directorio o no existe"\n    fi\ndone',
    executionCommand: './script.sh',
    initialState: (s) => { goHome(s); s.removeNode('/home/usuario/datos29'); s.createDir('/home/usuario/datos29'); s.createFile('/home/usuario/datos29/uno.txt', 'a\nb\nc\n'); s.createDir('/home/usuario/datos29/sub29'); s.createFile('/home/usuario/datos29/sub29/x.txt','x\n'); s.createFile('/home/usuario/datos29/sub29/y.txt','y\n'); },
    validationType: 'script', scriptInput: ['1','datos29'], expectedStdout: ['El archivo uno.txt tiene 3 lineas', 'El directorio sub29 tiene 2 archivos'], commands: ['ls','wc'], difficulty: 'difícil',
  },
  {
    id: 'p3-30', category: 'PARCIAL 3 - Sistemas de Archivos',
    instruction: 'Describir la siguiente línea e indicar de qué manera se visualiza el listado que contiene:\n/dev/sda1 /media/cdrom iso9660 ro,user,noauto 0 0',
    hint: 'Campos de fstab para un CD-ROM',
    solutionHint: '1er campo: archivo que representa la partición. 2do: punto de montaje (/media/cdrom). 3ro: tipo iso9660 (CD-ROM). Opciones: ro (solo lectura), user (cualquier usuario puede montar), noauto (no montar automáticamente). 5to: 0 (dump desactivado). 6to: 0 (fsck desactivado).',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /iso9660.*ro.*user.*noauto|cdrom.*solo.*lectura.*user/i, commands: ['mount'], difficulty: 'difícil',
  },
  {
    id: 'p3-31', category: 'PARCIAL 3 - Variables de Entorno',
    instruction: 'Completar:\nPara modificar el homedirectory debe cambiar el contenido de la variable ______\nPara modificar el prompt debe cambiar el contenido de la variable ______',
    hint: 'HOME y PS1',
    solutionHint: 'Para modificar el homedirectory debe cambiar HOME. Para modificar el prompt debe cambiar PS1.',
    executionCommand: 'export HOME=/nuevo/home\nexport PS1="\\u@\\h:\\w\\$ "',
    expectedOutput: '$ export HOME=/nuevo/home\nCambia el home directory a /nuevo/home para la sesión actual.\n\n$ export PS1="\\u@\\h:\\w\\$ "\nusuario@hostname:~$ (el prompt cambia)\n\nVariables:\n  HOME: define el directorio personal del usuario.\n  PS1: define la apariencia del prompt.\n    \\u = usuario, \\h = hostname, \\w = directorio actual, \\$ = $ o #.\n\nEstos cambios son SOLO para la sesión actual. Para hacerlos permanentes,\nagregar los export a ~/.bashrc o ~/.bash_profile.',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /HOME.*PS1|home.*prompt/i, commands: ['export'], difficulty: 'fácil',
  },
  {
    id: 'p3-32', category: 'PARCIAL 3 - Variables de Entorno',
    instruction: 'Crear la variable b guardando en ella la ruta /rhome/alumnox/dire10/dire20/dire30 y posteriormente transformarla en variable de entorno.',
    hint: 'b=... && export b',
    solutionHint: 'b=/rhome/alumnox/dire10/dire20/dire30 && export b',
    executionCommand: 'b=/rhome/alumnox/dire10/dire20/dire30 && export b',
    expectedOutput: 'Paso 1: crear variable LOCAL con la ruta:\n$ b=/rhome/alumnox/dire10/dire20/dire30\n\nPaso 2: exportarla para que sea variable de ENTORNO:\n$ export b\n\nVerificación:\n$ echo $b\n/rhome/alumnox/dire10/dire20/dire30\n\n$ env | grep ^b\nb=/rhome/alumnox/dire10/dire20/dire30\n\nEn un solo paso: b=/rhome/alumnox/dire10/dire20/dire30 && export b\n&& asegura que export solo se ejecute si la asignación fue exitosa.',
    initialState: goHome, validationType: 'state', validateState: (s) => ((s.shellVars ?? {}).b === '/rhome/alumnox/dire10/dire20/dire30' ? null : 'La variable b no contiene la ruta esperada. Creala y exportala (b=/rhome/alumnox/dire10/dire20/dire30 && export b).'), commands: ['export'], difficulty: 'medio',
  },
  {
    id: 'p3-33', category: 'PARCIAL 3 - Sistemas de Archivos',
    instruction: 'Listar los dispositivos del sistema Linux y si la ejecución fue exitosa agregar el listado a un archivo.',
    hint: 'ls /dev && ls /dev >> archi',
    solutionHint: 'ls /dev && ls /dev >> archi',
    initialState: goHome, validationType: 'command', expectedCommandRegex: /ls.*\/dev.*&&.*ls.*\/dev.*>>/, commands: ['ls'], difficulty: 'medio',
  },
  {
    id: 'p3-34', category: 'PARCIAL 3 - Swap',
    instruction: '¿Qué archivo contiene información sobre las áreas swap? Describir sus campos.',
    hint: '/proc/swaps',
    solutionHint: 'El archivo es /proc/swaps. Campos:\n1ro: Nombre del archivo.\n2do: Tipo (fichero o partición).\n3ro: Tamaño en Kbytes.\n4to: Cantidad utilizada en Kbytes.\n5to: Priority (menor número = mayor prioridad, más probabilidad de ser usada).',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /\/proc\/swaps[\s\S]*nombre[\s\S]*tipo[\s\S]*tamaño[\s\S]*utilizado[\s\S]*priority/i, commands: [], difficulty: 'medio',
  },
  {
    id: 'p3-35', category: 'PARCIAL 3 - Shell Scripting',
    instruction: 'Escribir un programa que permita crear un archivo asignándole por contenido 6 informes sobre memoria, procesos, uso de CPU, etc. generados cada 4 segundos.',
    hint: 'vmstat 4 6 > archivo (intervalo=4, cantidad=6)',
    solutionHint: '#!/bin/bash\necho -n "Ingrese el nombre del archivo: "\nread nuevo\nvmstat 4 6 > "$nuevo"\necho "El contenido del archivo $nuevo es el siguiente:"\nmore "$nuevo"',
    executionCommand: './script.sh',
    expectedOutput: 'Ingrese el nombre del archivo: informe.txt\nEl contenido del archivo informe.txt es el siguiente:\nprocs ---------memory---------- ---swap-- -----io---- -system-- ----cpu----\n r  b  swpd  free  buff  cache  si  so  bi  bo  in  cs us sy id wa\n 0  0  0  12345  6789   ...',
    initialState: (s) => { goHome(s); s.removeNode('/home/usuario/informe.txt'); }, validationType: 'script', scriptInput: ['informe.txt'], expectedStdout: ['El contenido del archivo informe.txt es el siguiente:'], validateState: (s) => { const c = s.readFile('/home/usuario/informe.txt') ?? ''; return c.includes('procs') ? null : 'informe.txt no contiene la salida de los informes de vmstat.'; }, commands: ['vmstat', 'more'], difficulty: 'medio',
  },
  {
    id: 'p3-36', category: 'PARCIAL 3 - Shell Scripting',
    instruction: 'Crear un programa que permita crear un enlace de cada archivo ordinario que hay en un directorio (utilizar estructura for).',
    hint: 'for con if -f, ln',
    solutionHint: '#!/bin/bash\necho -n "Ingrese directorio: "\nread vardir\nif [ -d "$vardir" ]\nthen\n    for i in `ls "$vardir"`\n    do\n        if [ -f "$vardir/$i" ]\n        then\n            echo -n "Ingrese el directorio destino: "\n            read vardestino\n            echo -n "Ingrese el nombre del enlace de $i: "\n            read varlink\n            ln "$vardir/$i" "$vardestino/$varlink"\n            echo "El enlace fue creado"\n        fi\n    done\nelse\n    echo "El archivo no es directorio o no existe"\nfi',
    executionCommand: './script.sh',
    expectedOutput: 'Ingrese directorio: datos36\nIngrese el directorio destino: dest36\nIngrese el nombre del enlace de reg36.txt: enlace36\nEl enlace fue creado',
    initialState: (s) => { goHome(s); s.removeNode('/home/usuario/datos36'); s.createDir('/home/usuario/datos36'); s.createFile('/home/usuario/datos36/reg36.txt', 'hola\n'); s.removeNode('/home/usuario/dest36'); s.createDir('/home/usuario/dest36'); }, validationType: 'script', scriptInput: ['datos36', 'dest36', 'enlace36'], expectedStdout: ['El enlace fue creado'], validateState: allOf(fileExists('dest36/enlace36'), sameInode('datos36/reg36.txt', 'dest36/enlace36')), commands: ['ln'], difficulty: 'difícil',
  },
  {
    id: 'p3-37', category: 'PARCIAL 3 - Variables de Entorno',
    instruction: 'Indicar el contenido de al menos 3 variables predeterminadas en el sistema.',
    hint: 'HOME, PS1, LOGNAME, PWD, etc.',
    solutionHint: 'HOME: ruta al homedirectory. PS1: el prompt. LOGNAME: nombre de usuario. PWD: camino absoluto del directorio actual.',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /HOME.*PS1.*LOGNAME|HOME.*PS1.*PWD/i, commands: ['echo'], difficulty: 'fácil',
  },
  {
    id: 'p3-38', category: 'PARCIAL 3 - Shell Scripting',
    instruction: 'Crear un programa que liste en formato extendido y en orden alfabético inverso el contenido de n directorios. El programa deberá verificar previamente si el archivo ingresado es de este tipo.',
    hint: 'until, ls -lr',
    solutionHint: '#!/bin/bash\ncaning=0\necho -n "Ingrese la cantidad de directorios: "\nread cantot\nuntil [ $caning -eq $cantot ]\ndo\n    echo -n "Ingrese directorio: "\n    read vardir\n    if [ -d "$vardir" ]\n    then\n        caning=`expr $caning + 1`\n        ls -lr "$vardir"\n    else\n        echo "El archivo no es directorio o no existe"\n    fi\ndone',
    executionCommand: './script.sh',
    expectedOutput: 'Ingrese la cantidad de directorios: 1\nIngrese directorio: datos38\n... zeta.txt antes que alfa.txt (orden alfabético inverso)',
    initialState: (s) => { goHome(s); s.removeNode('/home/usuario/datos38'); s.createDir('/home/usuario/datos38'); s.createFile('/home/usuario/datos38/alfa.txt', 'a\n'); s.createFile('/home/usuario/datos38/zeta.txt', 'z\n'); }, validationType: 'script', scriptInput: ['1', 'datos38'], expectedStdout: ['zeta.txt', 'alfa.txt'], commands: ['ls'], difficulty: 'difícil',
  },
  {
    id: 'p3-39', category: 'PARCIAL 3 - Shell Scripting',
    instruction: 'Crear un programa que verifique por cada archivo regular que hay en n directorios, si es ordinario y tiene permiso de escritura, en caso afirmativo que le agregue un listado con los nombres de todos los archivos (ordinarios o subdirectorios) del directorio actual.',
    hint: 'until + for, test -f -a -w, ls >>',
    solutionHint: '#!/bin/bash\ncaning=0\necho -n "Ingrese la cantidad de directorios: "\nread cantot\nuntil [ $caning -eq $cantot ]\ndo\n    echo -n "Ingrese directorio: "\n    read vardir\n    if [ -d "$vardir" ]\n    then\n        caning=`expr $caning + 1`\n        for i in `ls "$vardir"`\n        do\n            if [ -f "$vardir/$i" -a -w "$vardir/$i" ]\n            then\n                ls >> "$vardir/$i"\n                echo "El nuevo contenido del archivo $i es:"\n                more "$vardir/$i"\n            fi\n        done\n    else\n        echo "El archivo no es directorio o no existe"\n    fi\ndone',
    executionCommand: './script.sh',
    expectedOutput: 'Ingrese la cantidad de directorios: 1\nIngrese directorio: datos39\nEl nuevo contenido del archivo reg39.txt es:\n... (listado del directorio actual agregado)',
    initialState: (s) => { goHome(s); s.removeNode('/home/usuario/datos39'); s.createDir('/home/usuario/datos39'); s.createFile('/home/usuario/datos39/reg39.txt', 'base39\n'); const f = s.getNode('/home/usuario/datos39/reg39.txt'); if (f) s.setNode('/home/usuario/datos39/reg39.txt', { ...f, permissions: { ...f.permissions, mode: 'rw-rw-r--' } }); }, validationType: 'script', scriptInput: ['1', 'datos39'], expectedStdout: ['El nuevo contenido del archivo reg39.txt es:'], validateState: (s) => { const c = s.readFile('/home/usuario/datos39/reg39.txt') ?? ''; if (!c.startsWith('base39\n')) return 'No se conservó el contenido original de reg39.txt.'; return c.split('\n').filter(Boolean).length > 2 ? null : 'No se agregó el listado del directorio actual a reg39.txt.'; }, commands: ['ls'], difficulty: 'difícil',
  },
  {
    id: 'p3-40', category: 'PARCIAL 3 - Shell Scripting',
    instruction: 'Crear un programa que genere una copia de cada archivo regular que hay en n directorios (utilizar estructuras while y for).',
    hint: 'while + for, cp',
    solutionHint: '#!/bin/bash\ncaning=0\necho -n "Ingrese la cantidad de directorios: "\nread cantot\nwhile [ $caning -lt $cantot ]\ndo\n    echo -n "Ingrese directorio: "\n    read vardir\n    if [ -d "$vardir" ]\n    then\n        caning=`expr $caning + 1`\n        for i in `ls "$vardir"`\n        do\n            if [ -f "$vardir/$i" ]\n            then\n                echo -n "Ingrese el directorio destino: "\n                read vardestino\n                echo -n "Ingrese el nombre de la copia de $i: "\n                read varcop\n                cp "$vardir/$i" "$vardestino/$varcop"\n                echo "La copia fue creada"\n            fi\n        done\n    else\n        echo "El archivo no es directorio o no existe"\n    fi\ndone',
    executionCommand: './script.sh',
    expectedOutput: 'Ingrese la cantidad de directorios: 1\nIngrese directorio: datos40\nIngrese el directorio destino: dest40\nIngrese el nombre de la copia de reg40.txt: copia40\nLa copia fue creada',
    initialState: (s) => { goHome(s); s.removeNode('/home/usuario/datos40'); s.createDir('/home/usuario/datos40'); s.createFile('/home/usuario/datos40/reg40.txt', 'copiar40\n'); s.removeNode('/home/usuario/dest40'); s.createDir('/home/usuario/dest40'); }, validationType: 'script', scriptInput: ['1', 'datos40', 'dest40', 'copia40'], expectedStdout: ['La copia fue creada'], validateState: allOf(fileExists('dest40/copia40'), (s) => ((s.readFile('/home/usuario/dest40/copia40') ?? '') === 'copiar40\n' ? null : 'La copia no tiene el contenido esperado.')), commands: ['cp'], difficulty: 'difícil',
  },
  {
    id: 'p3-41', category: 'PARCIAL 3 - Shell Scripting',
    instruction: 'Crear un programa que agregue un listado de los 10 primeros comandos a cada archivo regular que hay en n directorios y muestre el contenido de cada uno de ellos de a 2 líneas por vez (utilizar estructuras until y for).',
    hint: 'until + for, head -10, more -2',
    solutionHint: '#!/bin/bash\ncaning=0\necho -n "Ingrese la cantidad de directorios: "\nread cantot\nuntil [ $caning -eq $cantot ]\ndo\n    echo -n "Ingrese directorio: "\n    read vardir\n    if [ -d "$vardir" ]\n    then\n        caning=`expr $caning + 1`\n        for i in `ls "$vardir"`\n        do\n            if [ -f "$vardir/$i" ]\n            then\n                ls /bin | head -10 >> "$vardir/$i"\n                echo "El nuevo contenido del archivo $i es:"\n                more -2 "$vardir/$i"\n            fi\n        done\n    else\n        echo "El archivo no es directorio o no existe"\n    fi\ndone',
    executionCommand: './script.sh',
    expectedOutput: 'Ingrese la cantidad de directorios: 1\nIngrese directorio: datos41\nEl nuevo contenido del archivo reg41.txt es:\n... (10 comandos de /bin agregados, mostrados de a 2 líneas)',
    initialState: (s) => { goHome(s); s.removeNode('/home/usuario/datos41'); s.createDir('/home/usuario/datos41'); s.createFile('/home/usuario/datos41/reg41.txt', 'base41\n'); }, validationType: 'script', scriptInput: ['1', 'datos41'], expectedStdout: ['El nuevo contenido del archivo reg41.txt es:'], validateState: (s) => { const c = s.readFile('/home/usuario/datos41/reg41.txt') ?? ''; if (!c.startsWith('base41\n')) return 'No se conservó el contenido original de reg41.txt.'; const extra = c.slice('base41\n'.length).split('\n').filter(Boolean); return extra.length === 10 ? null : `Se esperaban 10 comandos agregados a reg41.txt, hay ${extra.length}.`; }, commands: ['ls', 'head', 'more'], difficulty: 'difícil',
  },
  {
    id: 'p3-42', category: 'PARCIAL 3 - Shell Scripting',
    instruction: 'Crear un programa que agregue un listado de los últimos 3 dispositivos a cada archivo ordinario que hay en n directorios (utilizar estructuras while y for).',
    hint: 'while + for, tail -3 /dev',
    solutionHint: '#!/bin/bash\ncaning=0\necho -n "Ingrese la cantidad de directorios: "\nread cantot\nwhile [ $caning -lt $cantot ]\ndo\n    echo -n "Ingrese directorio: "\n    read vardir\n    if [ -d "$vardir" ]\n    then\n        caning=`expr $caning + 1`\n        for i in `ls "$vardir"`\n        do\n            if [ -f "$vardir/$i" ]\n            then\n                ls /dev | tail -3 >> "$vardir/$i"\n                echo "El nuevo contenido del archivo $i es:"\n                more "$vardir/$i"\n            fi\n        done\n    else\n        echo "El archivo no es directorio o no existe"\n    fi\ndone',
    executionCommand: './script.sh',
    expectedOutput: 'Ingrese la cantidad de directorios: 1\nIngrese directorio: datos42\nEl nuevo contenido del archivo reg42.txt es:\n... (últimos 3 dispositivos agregados)',
    initialState: (s) => { goHome(s); s.removeNode('/home/usuario/datos42'); s.createDir('/home/usuario/datos42'); s.createFile('/home/usuario/datos42/reg42.txt', 'base42\n'); }, validationType: 'script', scriptInput: ['1', 'datos42'], expectedStdout: ['El nuevo contenido del archivo reg42.txt es:'], validateState: (s) => { const c = s.readFile('/home/usuario/datos42/reg42.txt') ?? ''; if (!c.startsWith('base42\n')) return 'No se conservó el contenido original de reg42.txt.'; const extra = c.slice('base42\n'.length).split('\n').filter(Boolean); return extra.length === 3 ? null : `Se esperaban 3 dispositivos agregados a reg42.txt, hay ${extra.length}.`; }, commands: ['ls', 'tail', 'more'], difficulty: 'difícil',
  },
  {
    id: 'p3-43', category: 'PARCIAL 3 - Shell Scripting',
    instruction: 'Escribir un programa que permita crear un enlace de 3 archivos (uno por vez).',
    hint: 'until [ $caning -eq 3 ], ln',
    solutionHint: '#!/bin/bash\ncaning=0\nfor var in datos43/a.txt datos43/b.txt datos43/c.txt\ndo\n  caning=`expr $caning + 1`\n  nom="e$(basename $var .txt)"\n  ln "$var" "dest43/$nom"\n  echo "El enlace fue creado"\ndone',
    executionCommand: './script.sh',
    expectedOutput: 'El enlace fue creado\nEl enlace fue creado\nEl enlace fue creado',
    initialState: (s) => { goHome(s); s.removeNode('/home/usuario/datos43'); s.createDir('/home/usuario/datos43'); s.createFile('/home/usuario/datos43/a.txt','a\n'); s.createFile('/home/usuario/datos43/b.txt','b\n'); s.createFile('/home/usuario/datos43/c.txt','c\n'); s.removeNode('/home/usuario/dest43'); s.createDir('/home/usuario/dest43'); },
    validationType: 'script', expectedStdout: ['El enlace fue creado'], validateState: allOf(sameInode('datos43/a.txt','dest43/ea'), sameInode('datos43/b.txt','dest43/eb'), sameInode('datos43/c.txt','dest43/ec')), commands: ['ln'], difficulty: 'difícil',
  },
  {
    id: 'p3-44', category: 'PARCIAL 3 - Swap',
    instruction: 'Indicar cuál de las siguientes áreas swap tendrá mayor probabilidad de ser utilizada (justificar):\na) /dev/hda6 partition 123456 22340 -2\nb) /dev/hda4 partition 132143 25475 -5',
    hint: 'Menor número de prioridad = mayor prioridad',
    solutionHint: 'El área swap b (/dev/hda4 con priority -5) tiene menor número de prioridad (-5 < -2), por lo tanto tiene mayor prioridad y mayor probabilidad de ser utilizada.',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /[bB]\).*-\d|menor.*prioridad.*mayor.*probabilidad/i, commands: [], difficulty: 'medio',
  },
  {
    id: 'p3-45', category: 'PARCIAL 3 - Shell Scripting',
    instruction: 'Escribir un programa que permita mostrar los atributos de los archivos ordinarios que hay en un directorio. Utilizar parámetros posicionales.',
    hint: 'ls -l con parámetro posicional $1, controlar $# -eq 1',
    solutionHint: '#!/bin/bash\nif [ $# -eq 1 ]\nthen\n    if [ -d "$1" ]\n    then\n        ls -l "$1" | grep \'^-\'\n    else\n        echo "$1 no es un directorio válido."\n    fi\nelse\n    echo "Uso: $0 <directorio>"\nfi',
    executionCommand: './script.sh directorio45',
    initialState: (s) => { goHome(s); s.removeNode('/home/usuario/directorio45'); s.createDir('/home/usuario/directorio45'); s.createFile('/home/usuario/directorio45/reg45.txt', 'regular\n'); s.createDir('/home/usuario/directorio45/sub45'); }, validationType: 'script', scriptArgs: ['directorio45'], expectedStdout: ['reg45.txt'], commands: ['ls', 'grep'], difficulty: 'medio',
  },
  {
    id: 'p3-46', category: 'PARCIAL 3 - Swap',
    instruction: 'Indicar cuáles son los pasos que deben seguirse para crear un fichero swap de 1,5 Mb con bloques de 1Kb y con el nombre filesw.',
    hint: 'dd, mkswap, sync, swapon',
    solutionHint: 'dd if=/dev/zero of=filesw bs=1024 count=1536\nmkswap filesw 1536\nsync\nswapon filesw\n\nSignificado: dd crea una copia de /dev/zero con nombre filesw y tamaño bs×count = 1,5 Mb. bs=1024 bytes/bloque, count=1536 bloques (1,5×1024). mkswap inicializa el área swap. sync vuelca las modificaciones a disco. swapon activa el área swap.',
    executionCommand: 'dd if=/dev/zero of=filesw bs=1024 count=1536\nmkswap filesw 1536\nsync\nswapon filesw',
    expectedOutput: '$ dd if=/dev/zero of=filesw bs=1024 count=1536\n1536+0 records in\n1536+0 records out\n1572864 bytes (1,5 MB) copied\n\n$ mkswap filesw 1536\nSetting up swapspace version 1, size = 1572864 bytes\n\n$ sync\n(Vuelca los buffers a disco — sin salida)\n\n$ swapon filesw\n(Activa el área swap — sin salida si es exitoso)\n\nVerificación:\n$ swapon -s\nFilename               Type            Size      Used   Priority\nfilesw                 file            1536      0      -1\n\n$ cat /proc/swaps\nFilename               Type            Size      Used   Priority\nfilesw                 file            1536      0      -1\n\nResumen:\n dd     → crea el archivo del tamaño exacto\n mkswap → lo inicializa como área swap\n sync   → asegura que los datos estén en disco\n swapon → activa el área swap',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /dd.*of=filesw.*mkswap.*swapon/i, commands: ['dd', 'mkswap', 'swapon'], difficulty: 'difícil',
  },
  {
    id: 'p3-47', category: 'PARCIAL 3 - Swap',
    instruction: 'Indicar cuáles son los pasos que deben seguirse para crear un fichero swap de 1,75 Mb con el nombre archisw y bloques de 1Kb.',
    hint: 'dd, count=1792 (1,75×1024), mkswap, swapon',
    solutionHint: 'dd if=/dev/zero of=archisw bs=1024 count=1792\nmkswap archisw 1792\nsync\nswapon archisw\n\ncount=1792 (1,75×1024=1792).',
    executionCommand: 'dd if=/dev/zero of=archisw bs=1024 count=1792\nmkswap archisw 1792\nsync\nswapon archisw',
    expectedOutput: '$ dd if=/dev/zero of=archisw bs=1024 count=1792\n1792+0 records in\n1792+0 records out\n1835008 bytes (1,75 MB) copied\n\n$ mkswap archisw 1792\nSetting up swapspace version 1, size = 1835008 bytes\n\n$ sync\n\n$ swapon archisw\n\nVerificación:\n$ swapon -s\nFilename               Type            Size      Used   Priority\nfilesw                 file            1536      0      -1\narchisw                file            1792      0      -2\n\nNota: count=1792 = 1,75 × 1024 = 1792 bloques de 1024 bytes cada uno.',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /dd.*of=archisw.*mkswap.*archisw|count=1792/i, commands: ['dd', 'mkswap', 'swapon'], difficulty: 'difícil',
  },
  {
    id: 'p3-48', category: 'PARCIAL 3 - Usuarios y Grupos',
    instruction: 'Mostrar un listado que contenga sólo el nombre y el homedirectory de los usuarios del sistema.',
    hint: 'cut -d: -f1,6 /etc/passwd',
    solutionHint: 'cut -d: -f1,6 /etc/passwd',
    initialState: goHome, validationType: 'command', expectedCommandRegex: /cut\s+-d:\s+-f1,6\s+\/etc\/passwd/,
    commands: ['cut'], difficulty: 'fácil',
  },
  {
    id: 'p3-49', category: 'PARCIAL 3 - Usuarios y Grupos',
    instruction: 'Mostrar un listado que contenga sólo el nombre y el número de los grupos del sistema.',
    hint: 'cut -d: -f1,3 /etc/group',
    solutionHint: 'cut -d: -f1,3 /etc/group',
    initialState: goHome, validationType: 'command', expectedCommandRegex: /cut\s+-d:\s+-f1,3\s+\/etc\/group/,
    commands: ['cut'], difficulty: 'fácil',
  },
  {
    id: 'p3-50', category: 'PARCIAL 3 - Usuarios y Grupos',
    instruction: 'Cambiar al grupo "alumnos10" (número 210) los archivos del grupo "alu20" (número 340).',
    hint: 'find -gid -exec chgrp',
    solutionHint: 'find / -gid 340 -type f -exec chgrp alumnos10 {} \\;',
    initialState: goHome, validationType: 'command', expectedCommandRegex: /find.*-gid\s+340.*-exec.*chgrp/, commands: ['find', 'chgrp'], difficulty: 'difícil',
  },
  {
    id: 'p3-51', category: 'PARCIAL 3 - Sistemas de Archivos',
    instruction: 'Indicar qué información se obtiene a través del comando quota.',
    hint: 'Cuotas de disco de los usuarios',
    solutionHint: 'El comando quota permite conocer la cantidad de espacio de disco que tiene asignado un usuario y la cantidad de archivos que puede tener. A través de este comando es posible saber qué tan cerca está el usuario de los límites.',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /quota.*espacio.*disco.*límites|límites.*usuario.*cuota/i, commands: ['quota'], difficulty: 'medio',
  },
  {
    id: 'p3-52', category: 'PARCIAL 3 - Sistemas de Archivos',
    instruction: 'Si al ejecutar el comando mount observamos: /dev/sdc1 on /media/KINGSTON type vfat. Indicar de qué manera obtiene un listado de los archivos que contiene el pendrive.',
    hint: 'ls /media/KINGSTON',
    solutionHint: 'ls /media/KINGSTON',
    initialState: goHome, validationType: 'command', expectedCommandRegex: /ls\s+\/media\/KINGSTON/,
    commands: ['ls'], difficulty: 'fácil',
  },
  {
    id: 'p3-53', category: 'PARCIAL 3 - Sistemas de Archivos',
    instruction: 'Con el mismo mount: /dev/sdc1 on /media/KINGSTON type vfat. Indicar de qué manera visualizamos el contenido de un archivo llamado "apuntes" que tenemos en el pendrive.',
    hint: 'more /media/KINGSTON/apuntes',
    solutionHint: 'more /media/KINGSTON/apuntes',
    initialState: goHome, validationType: 'command', expectedCommandRegex: /more\s+\/media\/KINGSTON\/apuntes/,
    commands: ['more'], difficulty: 'fácil',
  },

  // ============ ANEXO: Editor vi ============

  {
    id: 'p3-vi01', category: 'ANEXO - Editor vi',
    instruction: '¿Cuáles son los dos modos básicos de operación del editor vi?',
    hint: 'Modo comandos y modo edición/inserción',
    solutionHint: 'Modo de comandos y modo de edición (o modo de entrada de texto). El modo por defecto es el de comandos, donde no se puede editar el texto directamente.',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /comandos.*edición|comandos.*inserción|command.*insert/i, commands: [], difficulty: 'fácil',
  },
  {
    id: 'p3-vi02', category: 'ANEXO - Editor vi',
    instruction: '¿Cómo se inicia vi para editar un archivo comenzando en la línea 5? ¿Y en la última línea?',
    hint: 'vi +N archivo, vi + archivo',
    solutionHint: 'vi +5 nombre_archivo (comienza en línea 5). vi + nombre_archivo (comienza en la última línea).',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /vi\s+\+5|vi\s+\+/i, commands: ['vi'], difficulty: 'fácil',
  },
  {
    id: 'p3-vi03', category: 'ANEXO - Editor vi',
    instruction: 'Indicar las teclas de movimiento del cursor en vi (arriba, abajo, izquierda, derecha).',
    hint: 'k, j, h, l',
    solutionHint: 'k (arriba), j (abajo), h (izquierda), l (derecha).',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /k.*arriba.*j.*abajo.*h.*izquierda.*l.*derecha|k.*j.*h.*l/i, commands: ['vi'], difficulty: 'fácil',
  },
  {
    id: 'p3-vi04', category: 'ANEXO - Editor vi',
    instruction: '¿Qué comando de vi permite insertar texto a partir de la posición del cursor? ¿Y al principio de la línea actual?',
    hint: 'i (insert), I (insert al inicio)',
    solutionHint: 'i inserta texto a partir de la posición del cursor. I inserta texto al principio de la línea actual.',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /i.*posicion.*cursor.*I.*principio/i, commands: ['vi'], difficulty: 'fácil',
  },
  {
    id: 'p3-vi05', category: 'ANEXO - Editor vi',
    instruction: '¿Cuál es el comando para borrar la línea actual en vi? ¿Y para borrar n líneas?',
    hint: 'dd, ndd',
    solutionHint: 'dd borra la línea actual. ndd borra n líneas hacia abajo incluyendo la actual.',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /dd.*línea.*actual.*ndd/i, commands: ['vi'], difficulty: 'fácil',
  },
  {
    id: 'p3-vi06', category: 'ANEXO - Editor vi',
    instruction: '¿Cómo se deshace el último comando en vi? ¿Y todos los cambios en la línea actual?',
    hint: 'u y U',
    solutionHint: 'u deshace el comando previo. U deshace todos los cambios realizados en la línea actual.',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /u.*deshace.*U.*todos.*línea/i, commands: ['vi'], difficulty: 'fácil',
  },
  {
    id: 'p3-vi07', category: 'ANEXO - Editor vi',
    instruction: '¿Cómo se guardan los cambios en vi sin salir? ¿Y cómo se guarda en un archivo diferente?',
    hint: ':w y :w nuevo_archivo',
    solutionHint: ':w guarda los cambios en el archivo actual. :w nuevo_archivo guarda los cambios como un archivo nuevo.',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /:w.*guarda|:w.*nuevo/i, commands: ['vi'], difficulty: 'fácil',
  },
  {
    id: 'p3-vi08', category: 'ANEXO - Editor vi',
    instruction: 'Indicar tres formas de salir de vi, y cuál de ellas NO guarda los cambios.',
    hint: 'ZZ, :wq, :q!',
    solutionHint: 'ZZ (guarda y sale). :wq (guarda y sale, igual que ZZ). :q! (abandona sin guardar los cambios).',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /ZZ.*wq.*q.*sin.*guardar|:q.*no.*guarda/i, commands: ['vi'], difficulty: 'fácil',
  },
  {
    id: 'p3-vi09', category: 'ANEXO - Editor vi',
    instruction: '¿Qué comando en vi posiciona el cursor al comienzo de la palabra anterior? ¿Y al final de la palabra siguiente?',
    hint: 'b (back), e (end)',
    solutionHint: 'b mueve al comienzo de la palabra anterior. e mueve al final de la palabra siguiente.',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /b.*comienzo.*palabra.*anterior.*e.*final.*siguiente/i, commands: ['vi'], difficulty: 'fácil',
  },
  {
    id: 'p3-vi10', category: 'ANEXO - Editor vi',
    instruction: '¿Cómo se busca una cadena hacia adelante en vi? ¿Y hacia atrás? ¿Cómo se va a la siguiente ocurrencia?',
    hint: '/cadena, ?cadena, n',
    solutionHint: '/cadena busca hacia adelante. ?cadena busca hacia atrás. n busca la siguiente ocurrencia (hacia adelante).',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /\/.*adelante.*\?.*atrás.*n.*siguiente/i, commands: ['vi'], difficulty: 'medio',
  },
  {
    id: 'p3-vi11', category: 'ANEXO - Editor vi',
    instruction: '¿Qué comando de vi permite pegar el último texto borrado? ¿Y cuál guarda la línea actual en memoria intermedia (sin borrarla)?',
    hint: 'p (paste), yy (yank)',
    solutionHint: 'p pega el contenido del buffer temporal. yy guarda (copia) la línea entera en la memoria intermedia.',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /p.*pegar.*yy.*guarda.*memoria|p.*buffer.*yy.*yank/i, commands: ['vi'], difficulty: 'medio',
  },
  {
    id: 'p3-vi12', category: 'ANEXO - Editor vi',
    instruction: '¿Cómo se inserta el contenido de un archivo dentro de vi tras la línea actual?',
    hint: ':r nombre_archivo',
    solutionHint: ':r fich permite insertar el contenido del fichero "fich" tras la línea actual.',
    initialState: goHome, validationType: 'text', expectedCommandRegex: /:r.*insertar|:r.*fich/i, commands: ['vi'], difficulty: 'medio',
  },

  {
    id: 'p3-dirmenu', category: 'PARCIAL 3 - Shell Scripting',
    instruction: `Se pide:

1) Crear un script Bash que reciba como único parámetro un directorio. El script debe validar que el parámetro fue proporcionado y que es un directorio válido. Si no se cumple, mostrar un mensaje de error y salir.

El script debe presentar un menú con las siguientes opciones:

A) Mostrar la cantidad de archivos regulares del directorio recibido.
B) Mostrar la cantidad de archivos cuyos nombres comiencen con la letra "b" (case-insensitive).
C) Copiar el contenido del directorio a un directorio destino solicitado al usuario. Si el directorio destino no existe, crearlo automáticamente.
D) Comprimir y empaquetar el directorio recibido como parámetro, generando un archivo en formato .tgz con el nombre "<directorio>.tgz" en la ubicación actual.
E) Salir.

El menú debe repetirse hasta que el usuario elija la opción E.`,
    hint: `Usá: if [ $# -eq 1 ], if [ -d "$1" ], find "$dir" -maxdepth 1 -type f | wc -l, find "$dir" -maxdepth 1 -type f -iname "b*" | wc -l, cp -r, tar czf. Creá el script con: cat > script.sh << 'EOF' ... EOF  |  Luego: chmod +x script.sh  |  Ejecutá con: ./script.sh`,
    solutionHint: `#!/bin/bash
if [ $# -ne 1 ]; then
  echo "Uso: $0 <directorio>"
  exit 1
fi
if [ ! -d "$1" ]; then
  echo "Error: '$1' no es un directorio válido."
  exit 1
fi
DIR="$1"
while true; do
  echo ""
  echo "=== GESTIÓN DE DIRECTORIOS ==="
  echo "A) Cantidad de archivos regulares"
  echo "B) Archivos que comienzan con 'b'"
  echo "C) Copiar contenido a directorio destino"
  echo "D) Comprimir en .tgz"
  echo "E) Salir"
  echo -n "Seleccione una opción: "
  read op
  case $op in
    a|A)
      cant=$(find "$DIR" -maxdepth 1 -type f | wc -l)
      echo "El directorio '$DIR' tiene $cant archivos regulares."
      ;;
    b|B)
      cant=$(find "$DIR" -maxdepth 1 -type f -iname "b*" | wc -l)
      echo "Hay $cant archivos que comienzan con 'b' en '$DIR'."
      ;;
    c|C)
      echo -n "Ingrese directorio destino: "
      read destino
      mkdir -p "$destino"
      cp -r "$DIR"/* "$destino"/
      echo "Contenido copiado a '$destino'."
      ;;
    d|D)
      tar czf "$(basename "$DIR").tgz" "$DIR"
      echo "Archivo '$(basename "$DIR").tgz' generado."
      ;;
    e|E)
      echo "Saliendo..."
      exit 0
      ;;
    *)
      echo "Opción inválida."
      ;;
  esac
done`,
    expectedOutput: `$ bash dirmenu.sh /home/usuario/dire
Error: falta el parámetro directorio.

$ bash dirmenu.sh /home/usuario/noexiste
Error: '/home/usuario/noexiste' no es un directorio válido.

$ bash dirmenu.sh /home/usuario/dire

=== GESTIÓN DE DIRECTORIOS ===
A) Cantidad de archivos regulares
B) Archivos que comienzan con 'b'
C) Copiar contenido a directorio destino
D) Comprimir en .tgz
E) Salir
Seleccione una opción: A
El directorio '/home/usuario/dire' tiene 5 archivos regulares.

Seleccione una opción: B
Hay 1 archivos que comienzan con 'b' en '/home/usuario/dire'.

Seleccione una opción: C
Ingrese directorio destino: /home/usuario/backup
Contenido copiado a '/home/usuario/backup'.

Seleccione una opción: D
Archivo 'dire.tgz' generado.

Seleccione una opción: E
Saliendo...`,
    initialState: goHome, validationType: 'text',
    expectedCommandRegex: /if\s+\[\s+\$#.*-ne\s+1\s+\]|if\s+\[\s+!.*-d|find.*-maxdepth.*-type\s+f.*wc\s+-l|find.*-iname.*wc\s+-l|cp\s+-r|mkdir\s+-p|tar\s+czf/i,
    commands: ['find', 'wc', 'cp', 'mkdir', 'tar'],
    difficulty: 'difícil',
  },

  {
    id: 'p3-dirmenu-teoria', category: 'PARCIAL 3 - Shell Scripting',
    instruction: `2) Responder brevemente:
a) ¿Qué hace el comando "free -m"? ¿Qué significan las columnas "used" y "available"?
b) ¿Qué hace el comando "mount"? Mencione un ejemplo de uso.
c) ¿Cuál es la diferencia entre "rm -r" y "rm -rf"?
d) ¿Qué hace el comando "chmod 755 archivo.sh"? Explique los permisos resultantes.
e) ¿Qué significa el operador "|" (pipe) en Linux? Dé un ejemplo.`,
    hint: 'a) free -m muestra la RAM en megabytes; used = en uso, available = disponible. b) mount incorpora un dispositivo al sistema de archivos (ej: mount /dev/sdc1 /media/usb). c) -r es recursivo, -f fuerza sin confirmar. d) 755 = rwxr-xr-x. e) El pipe conecta salida de un comando con entrada del siguiente.',
    solutionHint: `a) free -m muestra el uso de la memoria RAM del sistema en megabytes. La columna "used" indica la memoria en uso por los procesos, y "available" la memoria disponible para nuevos procesos sin usar swap.
b) mount incorpora un dispositivo (pendrive, partición, disco) al sistema de archivos, asociándolo a un directorio llamado punto de montaje. Ejemplo: mount /dev/sdc1 /media/usb.
c) rm -r elimina recursivamente un directorio y todo su contenido. rm -rf lo hace de forma forzada: no pide confirmación ni muestra errores si el archivo no existe.
d) chmod 755 archivo.sh cambia los permisos a rwxr-xr-x: el dueño lee, escribe y ejecuta (7); el grupo lee y ejecuta (5); y los demás leen y ejecutan (5).
e) El pipe (|) conecta la salida estándar de un comando con la entrada estándar del siguiente, permitiendo encadenar comandos. Ejemplo: ls | grep txt.`,
    initialState: goHome, validationType: 'text',
    expectedCommandRegex: /(?=.*free.*-m.*memoria)(?=.*mount.*dispositivo)(?=.*rm.*-rf)(?=.*chmod.*755)(?=.*pipe.*salida.*entrada|.*tuber[ií]a.*entrada)/is,
    commands: ['free', 'mount', 'rm', 'chmod', 'grep'],
    difficulty: 'difícil',
  },
];
