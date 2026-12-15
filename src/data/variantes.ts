import type { Challenge } from '../types';
import type { StoreType } from '../store/useTerminalStore';

// Variantes de examen pasadas por el usuario (scripts completos con menú).
// Cada consigna reproduce el comportamiento del script de referencia:
// la validación ejecuta la solución (solutionHint) con scriptArgs/scriptInput
// y exige los expectedStdout indicados. Tests: variantes.test.ts.

const HOME = '/home/usuario';

function goHome(s: StoreType) {
  s.setCwd(HOME);
}

export const VARIANTE_CHALLENGES: Challenge[] = [
  // ============ VARIANTE 12 ============
  {
    id: 'var-12', category: 'Variantes de parcial - Scripting', difficulty: 'difícil',
    instruction: 'Escribí el menú de la VARIANTE 12: A) empaquetar con `tar -czf /tmp/respaldo_ordenado.tar.gz` los `.sh` de un directorio pedido por teclado (revalidando que exista); B) últimas 10 líneas de `/etc/passwd` ordenadas inversamente; C) `du -sh` de cada parámetro directorio (avisar si no lo es); D) salir. Se ejecuta con parámetros `/etc`, `/tmp` y `/noexiste`. La corrida de validación prueba: A con un directorio inválido y después `/home/usuario/scripts12`, B, C y D.',
    hint: 'Menú `while`+`case` con opciones en mayúscula. En A, juntar los `.sh` en una variable y tar solo si no está vacía.',
    solutionHint: `#!/bin/bash

while true
do
    echo "========================================="
    echo "   VARIANTE 12 - MENU MAYUSCULAS Y TAR   "
    echo "========================================="
    echo "A) Empaquetar archivos .sh de un directorio en /tmp."
    echo "B) Últimas 10 líneas de /etc/passwd ordenadas inversamente."
    echo "C) Tamaño total legible (du -sh) de parámetros directorios."
    echo "D) Salir del programa."
    echo "========================================="
    read -p "Ingrese su opción: " op

    case $op in
        A)
            read -p "Ingrese la ruta del directorio: " dir
            while [ ! -d "$dir" ]
            do
                echo "Error: El directorio '$dir' no existe."
                read -p "Ingrese nuevamente la ruta del directorio: " dir
            done

            scripts=""
            for f in "$dir"/*.sh
            do
                [ -f "$f" ] && scripts="$scripts $f"
            done

            if [ -z "$scripts" ]; then
                echo "Aviso: No se encontraron archivos .sh en '$dir'."
            else
                tar -czf /tmp/respaldo_ordenado.tar.gz $scripts
                echo "Paquete /tmp/respaldo_ordenado.tar.gz creado."
            fi
            ;;

        B)
            tail -n 10 /etc/passwd | sort -r
            ;;

        C)
            if [ $# -eq 0 ]; then
                echo "Error: No se recibió ningún parámetro posicional."
            else
                for p in "$@"
                do
                    if [ -d "$p" ]; then
                        du -sh "$p"
                    else
                        echo "Aviso: '$p' no es un directorio válido."
                    fi
                done
            fi
            ;;

        D)
            echo "Saliendo del programa..."
            break
            ;;

        *)
            echo "Error: Opción incorrecta."
            ;;
    esac
    echo ""
done`,
    initialState: (s: StoreType) => {
      goHome(s);
      s.createDir('/home/usuario/scripts12');
      s.createFile('/home/usuario/scripts12/uno.sh', '#!/bin/bash\necho uno\n');
      s.createFile('/home/usuario/scripts12/dos.sh', '#!/bin/bash\necho dos\n');
      s.createFile('/home/usuario/scripts12/tres.txt', 'no es script\n');
    },
    validationType: 'script', commands: ['echo', 'read', 'tar', 'tail', 'sort', 'du'],
    scriptArgs: ['/etc', '/tmp', '/noexiste'],
    scriptInput: ['A', '/noexiste', '/home/usuario/scripts12', 'B', 'C', 'D'],
    expectedStdout: [
      'Paquete /tmp/respaldo_ordenado.tar.gz creado.',
      "Error: El directorio '/noexiste' no existe.",
      "Aviso: '/noexiste' no es un directorio válido.",
      '/etc',
      'Saliendo del programa...',
    ],
  },

  // ============ VARIANTE 11 ============
  {
    id: 'var-11', category: 'Variantes de parcial - Scripting', difficulty: 'difícil',
    instruction: 'Escribí el menú de la VARIANTE 11 (guardá antes `$1` en `primero`): a) porcentaje entero de Swap libre con `free -m | grep | tr | cut` (avisar si no hay Swap); b) enlaces duros en `/tmp` del primer parámetro por i-nodo (`ls -i`, `find -inum`), validando que sea regular; c) contar procesos de un usuario validado contra `/etc/passwd` (`ps -u --no-headers | wc -l`); d) salir. Se ejecuta con `/tmp/prueba.txt` (tiene un hardlink en `/tmp`): la validación prueba a, b, c con usuario `usuario` y d.',
    hint: 'a) La línea Swap de `free -m` tiene totales en campos 2 y 4 tras `tr -s`. b) El i-nodo sale de `ls -i | cut`.',
    solutionHint: `#!/bin/bash

primero="$1"

while true
do
    echo "========================================="
    echo "   VARIANTE 11 - SWAP, INODOS Y PROCESOS "
    echo "========================================="
    echo "a) Porcentaje entero de memoria Swap libre."
    echo "b) Buscar enlaces duros en /tmp del 1er parámetro (por i-nodo)."
    echo "c) Contar procesos activos de un usuario validado."
    echo "d) Salir del programa."
    echo "========================================="
    read -p "Ingrese su opción: " op

    case $op in
        a|A)
            swap_total=$(free -m | grep "^Swap:" | tr -s ' ' | cut -d ' ' -f 2)
            swap_libre=$(free -m | grep "^Swap:" | tr -s ' ' | cut -d ' ' -f 4)

            if [ -z "$swap_total" ] || [ "$swap_total" -eq 0 ]; then
                echo "Aviso: El sistema no tiene memoria Swap asignada (0 MB)."
            else
                porc_libre=$((swap_libre * 100 / swap_total))
                echo "Swap Total: \${swap_total}MB | Swap Libre: \${swap_libre}MB | Libre: $porc_libre%"
            fi
            ;;

        b|B)
            if [ -z "$primero" ]; then
                echo "Error: No se recibió ningún parámetro posicional."
            elif [ ! -f "$primero" ]; then
                echo "Error: El primer parámetro '$primero' no es un archivo regular."
            else
                inodo=$(ls -i "$primero" | tr -s ' ' | cut -d ' ' -f 1)
                echo "Buscando en /tmp archivos con i-nodo $inodo:"
                find /tmp -inum "$inodo" 2>/dev/null
            fi
            ;;

        c|C)
            read -p "Ingrese el nombre de usuario: " usu
            while [ -z "$usu" ] || ! grep -q "^$usu:" /etc/passwd
            do
                echo "Error: El usuario '$usu' no existe."
                read -p "Ingrese nuevamente el usuario: " usu
            done

            cant_proc=$(ps -u "$usu" --no-headers | wc -l)
            echo "El usuario '$usu' tiene $cant_proc proceso(s) activo(s)."
            ;;

        d|D)
            echo "Saliendo del programa..."
            break
            ;;

        *)
            echo "Error: Opción no válida."
            ;;
    esac
    echo ""
done`,
    initialState: goHome,
    validationType: 'script', commands: ['echo', 'read', 'free', 'grep', 'tr', 'cut', 'ls', 'find', 'ps', 'wc'],
    scriptArgs: ['/tmp/prueba.txt'],
    scriptInput: ['a', 'b', 'c', 'usuario', 'd'],
    expectedStdout: [
      'Swap Total: 2048MB | Swap Libre: 1592MB | Libre: 77%',
      'prueba-hardlink.txt',
      "El usuario 'usuario' tiene 4 proceso(s) activo(s).",
      'Saliendo del programa...',
    ],
  },

  // ============ VARIANTE 10 ============
  {
    id: 'var-10', category: 'Variantes de parcial - Scripting', difficulty: 'difícil',
    instruction: 'Escribí el menú de la VARIANTE 10: a) listar parámetros que son archivos regulares no vacíos (`-f` y `-s`); b) dar de baja un usuario con `userdel -r` revalidando que exista y que no sea `root` ni el usuario actual, e informar según `$?`; c) aplicar `chmod 750` a los regulares de un directorio pedido por teclado; d) salir. Se ejecuta con `notas.txt` y un archivo vacío de ejemplo; la validación prueba a, b con el usuario `ana` (creado en el entorno de práctica), c sobre `/home/usuario/perm10` y d.',
    hint: 'b) Condición del while: vacío, root, $USER o ausente en /etc/passwd. Después de userdel, mirar `$?`.',
    solutionHint: `#!/bin/bash

while true
do
    echo "========================================="
    echo "   VARIANTE 10 - BAJA USUARIO Y PERMISOS "
    echo "========================================="
    echo "a) Listar parámetros que son archivos no vacíos (-f y -s)."
    echo "b) Dar de baja un usuario del sistema (userdel -r)."
    echo "c) Asignar permisos 750 a archivos regulares de un directorio."
    echo "d) Salir del programa."
    echo "========================================="
    read -p "Ingrese su opción: " op

    case $op in
        a|A)
            if [ $# -eq 0 ]; then
                echo "Error: No se recibió ningún parámetro posicional."
            else
                echo "Archivos regulares no vacíos entre los parámetros:"
                for item in "$@"
                do
                    if [ -f "$item" ] && [ -s "$item" ]; then
                        echo "$item"
                    fi
                done
            fi
            ;;

        b|B)
            read -p "Ingrese el nombre del usuario a eliminar: " usu
            while [ -z "$usu" ] || [ "$usu" = "root" ] || [ "$usu" = "$USER" ] || ! grep -q "^$usu:" /etc/passwd
            do
                echo "Error: Usuario inexistente o protegido (no puede borrar root ni su propio usuario)."
                read -p "Ingrese otro nombre de usuario: " usu
            done

            userdel -r "$usu"
            if [ $? -eq 0 ]; then
                echo "Usuario '$usu' y su directorio personal eliminados."
            else
                echo "Error: No se pudo eliminar el usuario (requiere privilegios de root)."
            fi
            ;;

        c|C)
            read -p "Ingrese la ruta del directorio: " dir
            while [ ! -d "$dir" ]
            do
                echo "Error: '$dir' no es un directorio válido."
                read -p "Ingrese nuevamente el directorio: " dir
            done

            for arch in "$dir"/*
            do
                if [ -f "$arch" ]; then
                    chmod 750 "$arch"
                fi
            done
            echo "Permisos 750 aplicados a los archivos regulares en '$dir'."
            ;;

        d|D)
            echo "Saliendo del programa..."
            break
            ;;

        *)
            echo "Error: Opción incorrecta."
            ;;
    esac
    echo ""
done`,
    initialState: (s: StoreType) => {
      goHome(s);
      s.createFile('/home/usuario/vacio.txt', '');
      s.createDir('/home/usuario/perm10');
      s.createFile('/home/usuario/perm10/f1.txt', 'datos\n');
      const n = s.getNode('/etc/passwd');
      if (n) s.setNode('/etc/passwd', { ...n, content: (n.content ?? '') + 'ana:x:1001:1001:Ana,,,:/home/ana:/bin/bash\n' });
    },
    validationType: 'script', commands: ['echo', 'read', 'userdel', 'chmod'],
    scriptArgs: ['/home/usuario/notas.txt', '/home/usuario/vacio.txt'],
    scriptInput: ['a', 'b', 'ana', 'c', '/home/usuario/perm10', 'd'],
    expectedStdout: [
      'Archivos regulares no vacíos entre los parámetros:',
      "/home/usuario/notas.txt",
      "Usuario 'ana' y su directorio personal eliminados.",
      "Permisos 750 aplicados a los archivos regulares en '/home/usuario/perm10'.",
      'Saliendo del programa...',
    ],
  },

  // ============ VARIANTE 9 ============
  {
    id: 'var-09', category: 'Variantes de parcial - Scripting', difficulty: 'difícil',
    instruction: 'Escribí el menú de la VARIANTE 9: a) leer N (>0, revalidando) y luego N números; informar mayor, menor y % entero de múltiplos de 5; b) % de uso y punto de montaje de `df` con `tr -s`/`cut`; c) contar elementos ocultos de `$HOME` con `ls -la` y `grep -c "^."`; d) salir. La validación prueba a con N inválido (0) y después 3 números (10, -5, 15: los tres múltiplos de 5, 100%), b, c y d.',
    hint: 'En a) el primero inicializa mayor/menor. `%` entero entre paréntesis aritméticos: `$((num % 5))`.',
    solutionHint: `#!/bin/bash

while true
do
    echo "========================================="
    echo "   VARIANTE 9 - MAX/MIN Y MULTIPLOS DE 5 "
    echo "========================================="
    echo "a) Leer N números: hallar mayor, menor y % múltiplos de 5."
    echo "b) Ver % de uso y punto de montaje de particiones (df)."
    echo "c) Contar elementos ocultos en \\$HOME."
    echo "d) Salir del programa."
    echo "========================================="
    read -p "Ingrese su opción: " op

    case $op in
        a|A)
            read -p "Ingrese cantidad N de números (N > 0): " n
            while [ -z "$n" ] || [ "$n" -le 0 ] 2>/dev/null
            do
                echo "Error: N debe ser mayor que 0."
                read -p "Ingrese nuevamente N: " n
            done

            mult5=0
            i=1
            while [ $i -le $n ]
            do
                read -p "Ingrese el número $i: " num
                if [ $i -eq 1 ]; then
                    mayor=$num
                    menor=$num
                else
                    [ "$num" -gt "$mayor" ] && mayor=$num
                    [ "$num" -lt "$menor" ] && menor=$num
                fi

                if [ $((num % 5)) -eq 0 ]; then
                    mult5=$((mult5 + 1))
                fi
                i=$((i + 1))
            done

            porc5=$((mult5 * 100 / n))
            echo "Mayor: $mayor | Menor: $menor | Múltiplos de 5: $porc5%"
            ;;

        b|B)
            echo "% USO | PUNTO DE MONTAJE"
            df | tr -s ' ' | cut -d ' ' -f 5,6
            ;;

        c|C)
            cant_ocultos=$(ls -la "$HOME" | tail -n +2 | tr -s ' ' | cut -d ' ' -f 9 | grep -c "^\\.")
            echo "Cantidad de elementos ocultos en $HOME: $cant_ocultos"
            ;;

        d|D)
            echo "Saliendo del programa..."
            break
            ;;

        *)
            echo "Error: Opción no válida."
            ;;
    esac
    echo ""
done`,
    initialState: goHome,
    validationType: 'script', commands: ['echo', 'read', 'df', 'tr', 'cut', 'ls', 'tail', 'grep'],
    scriptInput: ['a', '0', '3', '10', '-5', '15', 'b', 'c', 'd'],
    expectedStdout: [
      'Error: N debe ser mayor que 0.',
      'Mayor: 15 | Menor: -5 | Múltiplos de 5: 100%',
      '% USO | PUNTO DE MONTAJE',
      'Cantidad de elementos ocultos en /home/usuario:',
      'Saliendo del programa...',
    ],
  },
  // ============ VARIANTE 8 ============
  {
    id: 'var-08', category: 'Variantes de parcial - Scripting', difficulty: 'difícil',
    instruction: 'Escribí el menú de la VARIANTE 8 (guardá `$1` en `primero`): a) líneas, palabras y caracteres del primer parámetro con `wc` y redirección de entrada; b) UID, GID y HOME de un usuario existente (revalidado contra `/etc/passwd`, campos cortados con `cut -d:`); c) programar `30 7 * * 1,3 who >> /tmp/accesos.log` agregándolo al crontab con `(crontab -l; echo ...) | crontab -`; d) salir. Se ejecuta con `/home/usuario/notas.txt`; la validación prueba a, b con `usuario`, c y d.',
    hint: 'a) `wc -l < "$primero"` dentro de `$(...)`. c) El subshell suma la línea nueva al crontab existente.',
    solutionHint: `#!/bin/bash

primero="$1"

while true
do
    echo "========================================="
    echo "   VARIANTE 8 - ARCHIVO, PASSWD Y CRON   "
    echo "========================================="
    echo "a) Contar líneas, palabras y caracteres del 1er parámetro."
    echo "b) Consultar UID, GID y HOME de un usuario existente."
    echo "c) Programar registro de 'who' lunes y miércoles a las 07:30."
    echo "d) Salir del programa."
    echo "========================================="
    read -p "Ingrese su opción: " op

    case $op in
        a|A)
            if [ -z "$primero" ]; then
                echo "Error: No se recibió ningún parámetro posicional."
            elif [ ! -f "$primero" ]; then
                echo "Error: El primer parámetro '$primero' no es un archivo regular."
            else
                echo "Líneas: $(wc -l < "$primero") | Palabras: $(wc -w < "$primero") | Caracteres: $(wc -c < "$primero")"
            fi
            ;;

        b|B)
            read -p "Ingrese un nombre de usuario existente: " usu
            while [ -z "$usu" ] || ! grep -q "^$usu:" /etc/passwd
            do
                echo "Error: El usuario '$usu' no existe en /etc/passwd."
                read -p "Ingrese nuevamente el nombre de usuario: " usu
            done

            linea=$(grep "^$usu:" /etc/passwd)
            uid=$(echo "$linea" | cut -d ':' -f 3)
            gid=$(echo "$linea" | cut -d ':' -f 4)
            home_dir=$(echo "$linea" | cut -d ':' -f 6)
            echo "Usuario: $usu | UID: $uid | GID: $gid | HOME: $home_dir"
            ;;

        c|C)
            tarea="30 7 * * 1,3 who >> /tmp/accesos.log"
            (crontab -l 2>/dev/null; echo "$tarea") | crontab -
            echo "Tarea programada en crontab: $tarea"
            ;;

        d|D)
            echo "Saliendo del programa..."
            break
            ;;

        *)
            echo "Error: Opción incorrecta."
            ;;
    esac
    echo ""
done`,
    initialState: goHome,
    validationType: 'script', commands: ['echo', 'read', 'wc', 'grep', 'cut', 'crontab'],
    scriptArgs: ['/home/usuario/notas.txt'],
    scriptInput: ['a', 'b', 'usuario', 'c', 'd'],
    expectedStdout: [
      'Líneas:',
      'Usuario: usuario | UID: 1000 | GID: 1000 | HOME: /home/usuario',
      'Tarea programada en crontab: 30 7 * * 1,3 who >> /tmp/accesos.log',
      'Saliendo del programa...',
    ],
  },

  // ============ VARIANTE 7 ============
  {
    id: 'var-07', category: 'Variantes de parcial - Scripting', difficulty: 'difícil',
    instruction: 'Escribí el menú de la VARIANTE 7: a) % entero de parámetros que son directorios; b) tamaño total en KB (`du -sk`) de un directorio pedido por teclado (revalidado); c) ejecutables para "otros" en `/bin` que empiezan con `g` (`ls -l /bin/g*`, grep de la cadena de permisos y `cut`); d) salir. Se ejecuta con `/etc`, `/tmp`, `/noexiste` y un archivo; la validación prueba a (2 de 4 = 50%), b con `/etc`, c y d.',
    hint: 'c) Los permisos de "otros" son el último carácter de la cadena: patrón `^-........x`.',
    solutionHint: `#!/bin/bash

while true
do
    echo "========================================="
    echo "   VARIANTE 7 - PORCENTAJE DIR Y DU -SK  "
    echo "========================================="
    echo "a) Porcentaje entero de parámetros que son directorios."
    echo "b) Espacio total en KB (du -sk) de un directorio por teclado."
    echo "c) Ejecutables para 'otros' en /bin que empiezan con 'g'."
    echo "d) Salir del programa."
    echo "========================================="
    read -p "Ingrese su opción: " op

    case $op in
        a|A)
            if [ $# -eq 0 ]; then
                echo "Error: No se recibió ningún parámetro posicional."
            else
                cant_dir=0
                for arg in "$@"
                do
                    if [ -d "$arg" ]; then
                        cant_dir=$((cant_dir + 1))
                    fi
                done
                porcentaje=$((cant_dir * 100 / $#))
                echo "Total parámetros: $# | Directorios válidos: $cant_dir | Porcentaje entero: $porcentaje%"
            fi
            ;;

        b|B)
            read -p "Ingrese la ruta del directorio: " dir
            while [ ! -d "$dir" ]
            do
                echo "Error: '$dir' no es un directorio válido."
                read -p "Ingrese nuevamente la ruta del directorio: " dir
            done

            echo "Tamaño total en Kilobytes de '$dir':"
            du -sk "$dir"
            ;;

        c|C)
            echo "Archivos en /bin que empiezan con 'g' y son ejecutables por otros:"
            ls -l /bin/g* 2>/dev/null | grep "^-........x" | tr -s ' ' | cut -d ' ' -f 9
            ;;

        d|D)
            echo "Saliendo del programa..."
            break
            ;;

        *)
            echo "Error: Opción incorrecta."
            ;;
    esac
    echo ""
done`,
    initialState: goHome,
    validationType: 'script', commands: ['echo', 'read', 'du', 'ls', 'grep', 'tr', 'cut'],
    scriptArgs: ['/etc', '/tmp', '/noexiste', '/home/usuario/notas.txt'],
    scriptInput: ['a', 'b', '/etc', 'c', 'd'],
    expectedStdout: [
      'Total parámetros: 4 | Directorios válidos: 2 | Porcentaje entero: 50%',
      "Tamaño total en Kilobytes de '/etc':",
      "Archivos en /bin que empiezan con 'g' y son ejecutables por otros:",
      'grep',
      'Saliendo del programa...',
    ],
  },

  // ============ VARIANTE 6 ============
  {
    id: 'var-06', category: 'Variantes de parcial - Scripting', difficulty: 'difícil',
    instruction: 'Escribí el menú de la VARIANTE 6 (guardá `$1` en `primero`): a) contar FIFO (`-p`) y sockets (`-S`) del primer parámetro; b) tamaño total en MB (`du -sm`) de un directorio pedido con ciclo `until` (revalidando dentro); c) mostrar los N archivos más antiguos de `/etc` (`ls -lt` + `tail`); d) salir. Se ejecuta con `/tmp` (tiene una tubería y un socket); la validación prueba a, b con un directorio inválido y después `/etc`, c con N=2 y d.',
    hint: 'b) Inicializá la variable vacía y el `until` la lee adentro. c) Los más antiguos quedan al final del `ls -lt`.',
    solutionHint: `#!/bin/bash

primero="$1"

while true
do
    echo "========================================="
    echo "   VARIANTE 6 - FIFO/SOCKET Y UNTIL      "
    echo "========================================="
    echo "a) Contar archivos FIFO (-p) y Socket (-S) en 1er parámetro."
    echo "b) Tamaño total en MB (du -sm) de un directorio (ciclo until)."
    echo "c) Mostrar los N archivos más antiguos de /etc."
    echo "d) Salir del programa."
    echo "========================================="
    read -p "Ingrese su opción: " op

    case $op in
        a|A)
            if [ -z "$primero" ]; then
                echo "Error: No se recibió ningún parámetro posicional."
            elif [ ! -d "$primero" ]; then
                echo "Error: El primer parámetro '$primero' no es un directorio válido."
            else
                fifos=0
                sockets=0
                for elem in "$primero"/*
                do
                    [ -p "$elem" ] && fifos=$((fifos + 1))
                    [ -S "$elem" ] && sockets=$((sockets + 1))
                done
                echo "En '$primero' -> Tuberías (FIFO): $fifos | Sockets: $sockets"
            fi
            ;;

        b|B)
            dir=""
            until [ -d "$dir" ]
            do
                read -p "Ingrese la ruta de un directorio válido: " dir
                if [ ! -d "$dir" ]; then
                    echo "Error: '$dir' no existe o no es un directorio."
                fi
            done

            echo "Tamaño total en Megabytes de '$dir':"
            du -sm "$dir"
            ;;

        c|C)
            read -p "Ingrese cantidad N de archivos antiguos a mostrar (N >= 1): " n
            while [ -z "$n" ] || [ "$n" -lt 1 ] 2>/dev/null
            do
                echo "Error: Debe ingresar un número entero mayor o igual a 1."
                read -p "Ingrese nuevamente N: " n
            done

            echo "Los $n archivos más antiguos en /etc son:"
            ls -lt /etc | grep "^-" | tail -n "$n" | tr -s ' ' | cut -d ' ' -f 6,7,8,9
            ;;

        d|D)
            echo "Saliendo del programa..."
            break
            ;;

        *)
            echo "Error: Opción incorrecta."
            ;;
    esac
    echo ""
done`,
    initialState: goHome,
    validationType: 'script', commands: ['echo', 'read', 'du', 'ls', 'grep', 'tail', 'tr', 'cut'],
    scriptArgs: ['/tmp'],
    scriptInput: ['a', 'b', '/noexiste', '/etc', 'c', '2', 'd'],
    expectedStdout: [
      "En '/tmp' -> Tuberías (FIFO): 1 | Sockets: 1",
      "Error: '/noexiste' no existe o no es un directorio.",
      "Tamaño total en Megabytes de '/etc':",
      'Los 2 archivos más antiguos en /etc son:',
      'Saliendo del programa...',
    ],
  },

  // ============ VARIANTE 5 ============
  {
    id: 'var-05', category: 'Variantes de parcial - Scripting', difficulty: 'difícil',
    instruction: 'Escribí el menú de la VARIANTE 5: a) contar procesos por estado (R, S, Z) desde `ps aux` cortando la columna STAT (campo 8 tras `tr -s`) y contando con `grep -c`; b) % entero de RAM usada con `free -m`; c) programar `0 4 15 * * df -h >> /var/log/disco_mensual.log` con `(crontab -l; echo ...) | crontab -`; d) salir. La validación prueba a, b, c y d.',
    hint: 'En `ps aux` real la columna STAT es la 8. `tail -n +2` saltea el encabezado.',
    solutionHint: `#!/bin/bash

while true
do
    echo "========================================="
    echo "   VARIANTE 5 - ESTADOS, RAM Y CRON      "
    echo "========================================="
    echo "a) Contar procesos por estado (Running, Sleeping, Zombie)."
    echo "b) Calcular porcentaje entero de memoria RAM usada."
    echo "c) Programar informe df -h los días 15 a las 04:00 hs."
    echo "d) Salir del programa."
    echo "========================================="
    read -p "Ingrese su opción: " op

    case $op in
        a|A)
            run=$(ps aux | tail -n +2 | tr -s ' ' | cut -d ' ' -f 8 | grep -c "^R")
            slp=$(ps aux | tail -n +2 | tr -s ' ' | cut -d ' ' -f 8 | grep -c "^S")
            zom=$(ps aux | tail -n +2 | tr -s ' ' | cut -d ' ' -f 8 | grep -c "^Z")
            echo "Procesos Running (R): $run"
            echo "Procesos Sleeping (S): $slp"
            echo "Procesos Zombie (Z): $zom"
            ;;

        b|B)
            mem_total=$(free -m | grep "^Mem:" | tr -s ' ' | cut -d ' ' -f 2)
            mem_usada=$(free -m | grep "^Mem:" | tr -s ' ' | cut -d ' ' -f 3)
            porc_ram=$((mem_usada * 100 / mem_total))
            echo "RAM Total: \${mem_total}MB | RAM Usada: \${mem_usada}MB | Porcentaje usado: $porc_ram%"
            ;;

        c|C)
            linea="0 4 15 * * df -h >> /var/log/disco_mensual.log"
            (crontab -l 2>/dev/null; echo "$linea") | crontab -
            echo "Tarea agregada a crontab: $linea"
            ;;

        d|D)
            echo "Saliendo del programa..."
            break
            ;;

        *)
            echo "Error: Opción no válida."
            ;;
    esac
    echo ""
done`,
    initialState: goHome,
    validationType: 'script', commands: ['echo', 'read', 'ps', 'tail', 'tr', 'cut', 'grep', 'free', 'crontab'],
    scriptInput: ['a', 'b', 'c', 'd'],
    expectedStdout: [
      'Procesos Running (R): 1',
      'Procesos Sleeping (S): 6',
      'Procesos Zombie (Z): 0',
      'Porcentaje usado:',
      'Tarea agregada a crontab: 0 4 15 * * df -h >> /var/log/disco_mensual.log',
      'Saliendo del programa...',
    ],
  },
  // ============ VARIANTE 4 ============
  {
    id: 'var-04', category: 'Variantes de parcial - Scripting', difficulty: 'difícil',
    instruction: 'Escribí el menú de la VARIANTE 4: a) por cada parámetro regular legible: cantidad de líneas (`wc -l <`) y primera línea (`head -n 1`); omitir el resto con aviso; b) empaquetar en `/tmp/filtrado.tar.gz` los archivos de un directorio (pedidos por teclado) con la extensión indicada; c) contar usuarios con `/bin/bash` y sin login interactivo en `/etc/passwd` (`grep -c`, `grep -cE`); d) salir. Se ejecuta con un archivo válido y uno inexistente; la validación prueba a, b (directorio `$HOME`, extensión `txt`), c y d.',
    hint: 'c) Contar al revés: `grep -cE "(/sbin/nologin|/bin/false)$"`.',
    solutionHint: `#!/bin/bash

while true
do
    echo "========================================="
    echo "   VARIANTE 4 - LECTURA Y FILTRADO TAR   "
    echo "========================================="
    echo "a) Analizar parámetros posicionales (líneas y cabecera)."
    echo "b) Empaquetar archivos por extensión en /tmp/filtrado.tar.gz."
    echo "c) Contar usuarios con /bin/bash vs sin acceso interactivo."
    echo "d) Salir del programa."
    echo "========================================="
    read -p "Ingrese su opción: " op

    case $op in
        a|A)
            if [ $# -eq 0 ]; then
                echo "Error: No se recibieron parámetros posicionales."
            else
                for p in "$@"
                do
                    if [ -f "$p" ] && [ -r "$p" ]; then
                        cant_l=$(wc -l < "$p")
                        primera=$(head -n 1 "$p")
                        echo "Archivo: $p | Líneas: $cant_l | 1ra línea: $primera"
                    else
                        echo "Omitido: '$p' no es un archivo regular legible."
                    fi
                done
            fi
            ;;

        b|B)
            read -p "Ingrese la ruta del directorio: " dir
            while [ ! -d "$dir" ]
            do
                echo "Error: Directorio inválido."
                read -p "Ingrese nuevamente un directorio válido: " dir
            done

            read -p "Ingrese la extensión sin punto (ej. txt, log, sh): " ext
            lista=""
            for f in "$dir"/*."$ext"
            do
                if [ -f "$f" ]; then
                    lista="$lista $f"
                fi
            done

            if [ -z "$lista" ]; then
                echo "Aviso: No hay archivos .$ext en '$dir'."
            else
                tar -czf /tmp/filtrado.tar.gz $lista 2>/dev/null
                echo "Paquete /tmp/filtrado.tar.gz creado exitosamente."
            fi
            ;;

        c|C)
            con_bash=$(grep -c "/bin/bash$" /etc/passwd)
            sin_login=$(grep -cE "(/sbin/nologin|/bin/false)$" /etc/passwd)
            echo "Usuarios con /bin/bash: $con_bash"
            echo "Usuarios con nologin/false: $sin_login"
            ;;

        d|D)
            echo "Saliendo del programa..."
            break
            ;;

        *)
            echo "Error: Opción incorrecta."
            ;;
    esac
    echo ""
done`,
    initialState: goHome,
    validationType: 'script', commands: ['echo', 'read', 'wc', 'head', 'tar', 'grep'],
    scriptArgs: ['/home/usuario/notas.txt', '/noexiste'],
    scriptInput: ['a', 'b', '/home/usuario', 'txt', 'c', 'd'],
    expectedStdout: [
      'Archivo: /home/usuario/notas.txt | Líneas:',
      "Omitido: '/noexiste' no es un archivo regular legible.",
      'Paquete /tmp/filtrado.tar.gz creado exitosamente.',
      'Usuarios con /bin/bash: 2',
      'Saliendo del programa...',
    ],
  },

  // ============ VARIANTE 3 ============
  {
    id: 'var-03', category: 'Variantes de parcial - Scripting', difficulty: 'difícil',
    instruction: 'Escribí el menú de la VARIANTE 3 (guardá `$1` en `primero`): a) GID y miembros de un grupo existente en `/etc/group` (revalidado; mostrar `Ninguno` si no tiene miembros con `${var:-...}`); b) contar archivos regulares vacíos (`-f` y no `-s`) del primer parámetro; c) top 5 grupos con mayor GID (`sort -t: -k3 -nr` + `cut` + `head`); d) salir. Se ejecuta con un directorio de práctica con 2 vacíos y 1 con contenido; la validación prueba a con `usuarios`, b, c y d.',
    hint: 'a) Campos de /etc/group: nombre(1), clave(2), GID(3), miembros(4).',
    solutionHint: `#!/bin/bash

primero="$1"

while true
do
    echo "========================================="
    echo "   VARIANTE 3 - GRUPOS Y ARCHIVOS VACIOS "
    echo "========================================="
    echo "a) Consultar GID y miembros de un grupo existente."
    echo "b) Contar archivos regulares vacíos (0 bytes) en 1er parámetro."
    echo "c) Top 5 grupos con mayor GID en /etc/group."
    echo "d) Salir del programa."
    echo "========================================="
    read -p "Ingrese su opción: " op

    case $op in
        a|A)
            read -p "Ingrese el nombre de un grupo existente: " grp
            while [ -z "$grp" ] || ! grep -q "^$grp:" /etc/group
            do
                echo "Error: El grupo '$grp' no existe en /etc/group."
                read -p "Ingrese nuevamente el nombre del grupo: " grp
            done

            gid=$(grep "^$grp:" /etc/group | cut -d ':' -f 3)
            miembros=$(grep "^$grp:" /etc/group | cut -d ':' -f 4)
            echo "Grupo: $grp | GID: $gid | Miembros: \${miembros:-Ninguno}"
            ;;

        b|B)
            if [ -z "$primero" ]; then
                echo "Error: No se recibió ningún parámetro posicional."
            elif [ ! -d "$primero" ]; then
                echo "Error: El primer parámetro '$primero' no es un directorio válido."
            else
                vacios=0
                for arch in "$primero"/*
                do
                    if [ -f "$arch" ] && [ ! -s "$arch" ]; then
                        vacios=$((vacios + 1))
                    fi
                done
                echo "Cantidad de archivos regulares vacíos en '$primero': $vacios"
            fi
            ;;

        c|C)
            echo "GRUPO | GID"
            sort -t ':' -k 3 -nr /etc/group | cut -d ':' -f 1,3 | head -n 5
            ;;

        d|D)
            echo "Saliendo del programa..."
            break
            ;;

        *)
            echo "Error: Opción no válida."
            ;;
    esac
    echo ""
done`,
    initialState: (s: StoreType) => {
      goHome(s);
      s.createDir('/home/usuario/vacios3');
      s.createFile('/home/usuario/vacios3/v1.txt', '');
      s.createFile('/home/usuario/vacios3/v2.txt', '');
      s.createFile('/home/usuario/vacios3/lleno.txt', 'contenido\n');
    },
    validationType: 'script', commands: ['echo', 'read', 'grep', 'cut', 'sort', 'head'],
    scriptArgs: ['/home/usuario/vacios3'],
    scriptInput: ['a', 'usuarios', 'b', 'c', 'd'],
    expectedStdout: [
      'Grupo: usuarios | GID: 100 | Miembros: usuario',
      "Cantidad de archivos regulares vacíos en '/home/usuario/vacios3': 2",
      'GRUPO | GID',
      'curso',
      'Saliendo del programa...',
    ],
  },

  // ============ VARIANTE 2 ============
  {
    id: 'var-02', category: 'Variantes de parcial - Scripting', difficulty: 'difícil',
    instruction: 'Escribí el menú de la VARIANTE 2: a) promedio entero de los argumentos posicionales negativos (suma y cantidad; avisar si no hay); b) `df -k` de un directorio pedido por teclado (revalidado); c) cantidad de archivos regulares escribibles por mí en `/tmp` (`-f` y `-w`); d) salir. Se ejecuta con `-5`, `3`, `-10` y un texto (no numérico); la validación prueba a (promedio -7), b con `/etc`, c y d.',
    hint: 'La división entera trunca: -15/2 = -7. Un argumento no numérico no debe romper el `[ -lt 0 ]`.',
    solutionHint: `#!/bin/bash

while true
do
    echo "========================================="
    echo "   VARIANTE 2 - NEGATIVOS Y DISCO KB     "
    echo "========================================="
    echo "a) Promedio entero de argumentos posicionales negativos."
    echo "b) Espacio usado y disponible en KB (df -k) de un directorio."
    echo "c) Cantidad de archivos escribibles por mí en /tmp."
    echo "d) Salir del programa."
    echo "========================================="
    read -p "Ingrese su opción: " op

    case $op in
        a|A)
            if [ $# -eq 0 ]; then
                echo "Error: No se recibió ningún parámetro posicional."
            else
                suma=0
                cant_neg=0
                for num in "$@"
                do
                    if [ "$num" -lt 0 ]; then
                        suma=$((suma + num))
                        cant_neg=$((cant_neg + 1))
                    fi
                done

                if [ $cant_neg -eq 0 ]; then
                    echo "Aviso: No se ingresaron números negativos entre los parámetros."
                else
                    prom=$((suma / cant_neg))
                    echo "Cantidad de negativos: $cant_neg | Suma: $suma | Promedio entero: $prom"
                fi
            fi
            ;;

        b|B)
            read -p "Ingrese la ruta del directorio: " dir
            while [ ! -d "$dir" ]
            do
                echo "Error: '$dir' no es un directorio válido."
                read -p "Ingrese nuevamente la ruta de un directorio existente: " dir
            done

            echo "Informe en Kilobytes (df -k) para '$dir':"
            df -k "$dir"
            ;;

        c|C)
            cont_w=0
            for item in /tmp/*
            do
                if [ -f "$item" ] && [ -w "$item" ]; then
                    cont_w=$((cont_w + 1))
                fi
            done
            echo "Cantidad de archivos regulares con permiso de escritura en /tmp: $cont_w"
            ;;

        d|D)
            echo "Saliendo del programa..."
            break
            ;;

        *)
            echo "Error: Opción incorrecta."
            ;;
    esac
    echo ""
done`,
    initialState: goHome,
    validationType: 'script', commands: ['echo', 'read', 'df'],
    scriptArgs: ['-5', '3', '-10', 'abc'],
    scriptInput: ['a', 'b', '/etc', 'c', 'd'],
    expectedStdout: [
      'Cantidad de negativos: 2 | Suma: -15 | Promedio entero: -7',
      "Informe en Kilobytes (df -k) para '/etc':",
      'Cantidad de archivos regulares con permiso de escritura en /tmp:',
      'Saliendo del programa...',
    ],
  },

  // ============ VARIANTE 1 ============
  {
    id: 'var-01', category: 'Variantes de parcial - Scripting', difficulty: 'difícil',
    instruction: 'Escribí el menú de la VARIANTE 1 (guardá `$1` en `primero`): a) % entero de enlaces simbólicos del primer parámetro contando líneas de `ls -l` que empiezan con `l` (0% si está vacío); b) comparar dos archivos regulares pedidos por teclado: mismo i-nodo con `-ef`, más reciente con `-nt`/`-ot`, o misma fecha; c) salir. Se ejecuta con un directorio de práctica (2 archivos y 1 enlace sobre 3 entradas = 33%); la validación prueba a, b comparando sus dos archivos y c.',
    hint: 'b) `-ef` compara dispositivo+i-nodo. Ojo: `-nt` y `-ot` son operadores de `[ ]`, no de `test` de strings.',
    solutionHint: `#!/bin/bash

primero="$1"

while true
do
    echo "========================================="
    echo "    VARIANTE 1 - ENLACES Y COMPARACION   "
    echo "========================================="
    echo "a) Porcentaje entero de enlaces simbólicos (1er parámetro)."
    echo "b) Comparar antigüedad e i-nodo de dos archivos regulares."
    echo "c) Salir del programa."
    echo "========================================="
    read -p "Ingrese su opción: " op

    case $op in
        a|A)
            if [ -z "$primero" ]; then
                echo "Error: No se recibió ningún parámetro posicional."
            elif [ ! -d "$primero" ]; then
                echo "Error: El primer parámetro '$primero' no es un directorio válido."
            else
                total=$(ls -l "$primero" | tail -n +2 | wc -l)
                if [ $total -eq 0 ]; then
                    echo "El directorio está vacío (0%)."
                else
                    enlaces=$(ls -l "$primero" | grep "^l" | wc -l)
                    porcentaje=$((enlaces * 100 / total))
                    echo "Porcentaje entero de enlaces simbólicos en '$primero': $porcentaje%"
                fi
            fi
            ;;

        b|B)
            read -p "Ingrese ruta del primer archivo regular: " f1
            while [ ! -f "$f1" ]
            do
                echo "Error: '$f1' no es un archivo regular válido."
                read -p "Vuelva a ingresar el primer archivo regular: " f1
            done

            read -p "Ingrese ruta del segundo archivo regular: " f2
            while [ ! -f "$f2" ]
            do
                echo "Error: '$f2' no es un archivo regular válido."
                read -p "Vuelva a ingresar el segundo archivo regular: " f2
            done

            if [ "$f1" -ef "$f2" ]; then
                echo "Ambos archivos apuntan al mismo i-nodo (son enlaces duros entre sí)."
            elif [ "$f1" -nt "$f2" ]; then
                echo "'$f1' es más reciente que '$f2'."
            elif [ "$f1" -ot "$f2" ]; then
                echo "'$f2' es más reciente que '$f1'."
            else
                echo "Ambos archivos tienen exactamente la misma fecha de modificación."
            fi
            ;;

        c|C)
            echo "Saliendo del programa..."
            break
            ;;

        *)
            echo "Error: Opción no válida."
            ;;
    esac
    echo ""
done`,
    initialState: (s: StoreType) => {
      goHome(s);
      s.createDir('/home/usuario/links1');
      s.createFile('/home/usuario/links1/f1.txt', 'uno\n');
      s.createFile('/home/usuario/links1/f2.txt', 'dos\n');
      const src = s.getNode('/home/usuario/links1/f1.txt');
      if (src) {
        s.setNode('/home/usuario/links1/enlace_f1', { ...src, name: 'enlace_f1', type: 'l', linkTarget: '/home/usuario/links1/f1.txt', inode: 999001 });
      }
    },
    validationType: 'script', commands: ['echo', 'read', 'ls', 'tail', 'wc', 'grep'],
    scriptArgs: ['/home/usuario/links1'],
    scriptInput: ['a', 'b', '/home/usuario/links1/f1.txt', '/home/usuario/links1/f2.txt', 'c'],
    expectedStdout: [
      "Porcentaje entero de enlaces simbólicos en '/home/usuario/links1': 33%",
      'Saliendo del programa...',
    ],
    expectedStdoutRegex: /mismo i-nodo|más reciente|misma fecha de modificación/,
  },
  // ============ MENU U13 ============
  {
    id: 'var-u13', category: 'Variantes de parcial - Scripting', difficulty: 'difícil',
    instruction: 'Escribí el menú U13: a) variables especiales `$0`, `$$`, `$#`, `$@`, `$-`; b) sustituciones `${var-}`, `${var=}`, `${var+}`, `${#var}` tras `unset`; c) `declare -i` (sumar 10 a lo leído) y `declare -r`; d) auditar directorios estándar (`ls -A` + `wc -l`); e) `read v1 v2 v3` múltiple y comparaciones con `test`; f) variables de entorno; g) salir. Se ejecuta con parámetros `hola` y `mundo`; la validación prueba todas las opciones (en c lee 5; en e lee `3 3 7`).',
    hint: 'e) Un solo `read` puede cargar varias variables. `$!` es el PID del último `&`, `$-` las opciones de la shell.',
    solutionHint: `#!/bin/bash

while true
do
    echo "========================================="
    echo "   MENU U13: VARIABLES Y PROGRAMACION    "
    echo "========================================="
    echo "a. Mostrar variables especiales (\\$0, \\$\\$, \\$#, \\$@, \\$-)."
    echo "b. Probar sustituciones \\\${var-x}, \\\${var+x}, \\\${var=x} y \\\${#var}."
    echo "c. Probar 'declare -i' (entero) y 'declare -r' (solo lectura)."
    echo "d. Auditar directorios estándar de Linux (/bin, /etc, /dev...)."
    echo "e. Lectura múltiple (read v1 v2 v3) y comparaciones 'test'."
    echo "f. Mostrar variables de entorno (HOME, LOGNAME, PATH, SHELL, TERM)."
    echo "g. Salir."
    echo "========================================="
    read -p "Ingrese su opción: " op

    case $op in
        a|A)
            echo "Nombre del script (\\$0): $0"
            echo "PID del proceso actual (\\$\\$): $$"
            echo "Cantidad de parámetros (\\$#): $#"
            echo "Lista de parámetros (\\$@): $@"
            echo "Opciones del shell (\\$-): $-"
            ;;

        b|B)
            unset prueba_var
            echo "1. Variable sin definir -> \\\${prueba_var-ValorPorDefecto}: \${prueba_var-ValorPorDefecto}"
            echo "2. Asignación si no existe -> \\\${prueba_var=NuevoValor}: \${prueba_var=NuevoValor}"
            echo "3. Si está configurada -> \\\${prueba_var+EstaConfigurada}: \${prueba_var+EstaConfigurada}"
            echo "4. Longitud en caracteres (\\\${#prueba_var}): \${#prueba_var}"
            ;;

        c|C)
            declare -i numero
            read -p "Ingrese un número entero: " numero
            numero=$numero+10
            echo "Resultado tras sumar 10 como entero (declare -i): $numero"

            declare -r constante="SOLO_LECTURA"
            echo "Constante declarada (declare -r): $constante"
            ;;

        d|D)
            for d in /bin /lib /etc /dev /usr /var /tmp /mnt /home /proc /sbin
            do
                if [ -d "$d" ]; then
                    cant=$(ls -A "$d" 2>/dev/null | wc -l)
                    echo "$d -> Existe ($cant elementos)"
                else
                    echo "$d -> No existe"
                fi
            done
            ;;

        e|E)
            read -p "Ingrese tres números separados por espacio (v1 v2 v3): " v1 v2 v3
            if test "$v1" -eq "$v2"; then
                echo "$v1 es igual a $v2 (-eq)"
            elif test "$v1" -gt "$v2"; then
                echo "$v1 es mayor que $v2 (-gt)"
            else
                echo "$v1 es menor que $v2 (-lt)"
            fi
            echo "Tercer valor ingresado: $v3"
            ;;

        f|F)
            echo "HOME: $HOME"
            echo "LOGNAME: $LOGNAME"
            echo "SHELL: $SHELL"
            echo "TERM: $TERM"
            echo "PS1: $PS1"
            echo "PATH: $PATH"
            ;;

        g|G)
            echo "Saliendo..."
            break
            ;;

        *)
            echo "Error: Opción incorrecta."
            ;;
    esac
    echo ""
done`,
    initialState: goHome,
    validationType: 'script', commands: ['echo', 'read', 'ls', 'wc', 'test'],
    scriptArgs: ['hola', 'mundo'],
    scriptInput: ['a', 'b', 'c', '5', 'd', 'e', '3 3 7', 'f', 'g'],
    expectedStdout: [
      'Cantidad de parámetros ($#): 2',
      '1. Variable sin definir',
      'ValorPorDefecto',
      'Resultado tras sumar 10 como entero (declare -i): 15',
      'Constante declarada (declare -r): SOLO_LECTURA',
      '/etc -> Existe',
      '3 es igual a 3 (-eq)',
      'Tercer valor ingresado: 7',
      'HOME: /home/usuario',
      'Saliendo...',
    ],
  },

  // ============ MENU U2/U10/U12 ============
  {
    id: 'var-u2', category: 'Variantes de parcial - Scripting', difficulty: 'difícil',
    instruction: 'Escribí el menú U2/U10/U12: a) `mount`, `fdisk -l` y `df -m` (primeras líneas); b) montar `-o ro` o desmontar según lo pedido; c) `quota -u` de un usuario existente; d) imprimir/listar/borrar trabajos (`lpr`/`lpq`/`lprm`); e) `who`, `finger`, estado y cambio de `mesg`; f) `wall` o `mail -s`; g) programar `shutdown -r +10` o cancelar con `-c`; h) salir. La validación recorre todas las opciones con entradas válidas.',
    hint: 'En d/f/g hay un submenú con `case` o `if` anidado según el número elegido.',
    solutionHint: `#!/bin/bash

while true
do
    echo "========================================="
    echo "  MENU U2, U10, U12: DISCOS Y COMUNIC.   "
    echo "========================================="
    echo "a. Ver montajes (mount), particiones (fdisk -l) y df (-m / -k)."
    echo "b. Montar en solo lectura (mount -o ro) o desmontar (umount)."
    echo "c. Consultar cuota de usuario (quota -u)."
    echo "d. Cola de impresión: enviar (lpr), listar (lpq), borrar (lprm)."
    echo "e. Ver conectados (who / finger) y configurar mensajes (mesg)."
    echo "f. Enviar mensaje masivo (wall) o correo (mail)."
    echo "g. Programar apagado/reinicio (shutdown) o cancelar (-c)."
    echo "h. Salir."
    echo "========================================="
    read -p "Ingrese su opción: " op

    case $op in
        a|A)
            mount | head -n 5
            fdisk -l 2>/dev/null | head -n 10
            df -m
            ;;

        b|B)
            read -p "¿Montar (m) o Desmontar (u)?: " acc
            if [ "$acc" = "m" ]; then
                read -p "Dispositivo (ej. /dev/sdb1): " disp
                read -p "Punto de montaje (ej. /mnt): " pto
                if [ -b "$disp" ] && [ -d "$pto" ]; then
                    mount -o ro "$disp" "$pto"
                else
                    echo "Error: Dispositivo de bloque o punto de montaje inválido."
                fi
            elif [ "$acc" = "u" ]; then
                read -p "Ruta del punto de montaje o dispositivo: " pto
                umount "$pto"
            fi
            ;;

        c|C)
            read -p "Ingrese usuario a consultar cuota: " usu
            if grep -q "^$usu:" /etc/passwd; then
                quota -u "$usu"
            else
                echo "Error: Usuario no encontrado."
            fi
            ;;

        d|D)
            read -p "1-Imprimir (lpr) | 2-Ver cola (lpq) | 3-Borrar trabajo (lprm): " imp
            case $imp in
                1)
                    read -p "Archivo a imprimir: " arch
                    [ -f "$arch" ] && lpr "$arch" || echo "Archivo no encontrado."
                    ;;
                2)
                    lpq
                    ;;
                3)
                    read -p "Número de trabajo (job): " job
                    lprm "$job"
                    ;;
            esac
            ;;

        e|E)
            who
            finger 2>/dev/null
            echo "Estado actual de mesg: $(mesg)"
            read -p "¿Cambiar estado de mesg? (y/n/enter para omitir): " m_op
            if [ "$m_op" = "y" ] || [ "$m_op" = "n" ]; then
                mesg "$m_op"
                echo "Nuevo estado: $(mesg)"
            fi
            ;;

        f|F)
            read -p "1-Mensaje a todos (wall) | 2-Correo a usuario (mail): " com
            if [ "$com" = "1" ]; then
                read -p "Texto del mensaje: " txt
                echo "$txt" | wall
            elif [ "$com" = "2" ]; then
                read -p "Usuario destino: " dest
                read -p "Asunto: " tema
                read -p "Cuerpo del mensaje: " cuerpo
                echo "$cuerpo" | mail -s "$tema" "$dest"
            fi
            ;;

        g|G)
            read -p "1-Programar reinicio en 10 min | 2-Cancelar shutdown: " sh_op
            if [ "$sh_op" = "1" ]; then
                shutdown -r +10 "Mantenimiento programado del sistema"
            elif [ "$sh_op" = "2" ]; then
                shutdown -c
                echo "Apagado/reinicio cancelado."
            fi
            ;;

        h|H)
            echo "Saliendo..."
            break
            ;;

        *)
            echo "Error: Opción no válida."
            ;;
    esac
    echo ""
done`,
    initialState: goHome,
    validationType: 'script', commands: ['echo', 'read', 'mount', 'fdisk', 'df', 'umount', 'quota', 'lpr', 'lpq', 'lprm', 'who', 'finger', 'mesg', 'wall', 'mail', 'shutdown'],
    scriptInput: [
      'a',
      'b', 'm', '/dev/sdb1', '/mnt',
      'c', 'usuario',
      'd', '1', '/home/usuario/notas.txt',
      'd', '2',
      'e', 'n',
      'f', '1', 'mensaje de prueba',
      'f', '2', 'ana', 'AsuntoX', 'CuerpoX',
      'g', '2',
      'h',
    ],
    expectedStdout: [
      'Filesystem',
      'Disco /dev/sda',
      'Estado actual de mesg:',
      'Apagado/reinicio cancelado.',
      'Saliendo...',
    ],
  },

  // ============ MENU U8/U9 ============
  {
    id: 'var-u8', category: 'Variantes de parcial - Scripting', difficulty: 'difícil',
    instruction: 'Escribí el menú U8/U9: a) `ps -t <tty>` y `ps -r`; b) validar un PID con regex `[[ =~ ]]` y existencia (`ps -p`), y enviarle señal 2 o 9 con `kill`; c) lanzar un comando en background (`&`), mostrar `$!` y `jobs`; d) programar con `at now + 5 minutes` y `batch`, listar con `atq`; e) `uptime` y agendarlo en crontab cada hora en el minuto pedido (validado 0-59); f) `free -m -t` y `vmstat 2 3`; g) `sync` y `swapon -s`; h) salir. La validación recorre todas las opciones (PID 1234 con señal 9; comando `sleep 30`; minuto 30).',
    hint: 'b) `continue` dentro del case vuelve al menú sin ejecutar el kill. e) Validar el minuto con `[[ =~ ^[0-9]+$ ]]` y rango con `[ ]`.',
    solutionHint: `#!/bin/bash

while true
do
    echo "========================================="
    echo "    MENU U8 y U9: PROCESOS Y MEMORIA     "
    echo "========================================="
    echo "a. Ver procesos por terminal (ps -t) y en ejecución (ps -r)."
    echo "b. Interrumpir (kill -2) o matar (kill -9) un proceso."
    echo "c. Ejecutar comando en background (&) y mostrar PID (\\$!)."
    echo "d. Programar tarea con 'at' y con 'batch'."
    echo "e. Ver desempeño (uptime) y programar en crontab."
    echo "f. Ver memoria (free -m -t) y vmstat (3 muestras cada 2s)."
    echo "g. Sincronizar disco (sync) y ver estado de Swap (swapon -s)."
    echo "h. Salir."
    echo "========================================="
    read -p "Ingrese su opción: " op

    case $op in
        a|A)
            read -p "Ingrese terminal (ej. pts/0 o tty1): " term
            ps -t "$term"
            echo "--- Procesos en estado Running (ps -r) ---"
            ps -r
            ;;

        b|B)
            read -p "Ingrese PID: " pid
            if ! [[ "$pid" =~ ^[0-9]+$ ]] || ! ps -p "$pid" > /dev/null 2>&1; then
                echo "Error: PID inválido o inexistente."
                continue
            fi
            read -p "Elija señal: 2 (SIGINT) o 9 (SIGKILL): " sig
            if [ "$sig" = "2" ] || [ "$sig" = "9" ]; then
                kill -$sig "$pid"
                echo "Señal -$sig enviada a $pid."
            else
                echo "Error: Señal no admitida."
            fi
            ;;

        c|C)
            read -p "Ingrese comando a lanzar en background (ej. sleep 30): " cmd
            $cmd &
            echo "Iniciado en segundo plano con PID: $!"
            jobs
            ;;

        d|D)
            read -p "Ingrese comando para ejecutar en 5 minutos (at): " cmd_at
            echo "$cmd_at" | at now + 5 minutes 2>/dev/null
            read -p "Ingrese comando para ejecutar cuando baje la carga (batch): " cmd_batch
            echo "$cmd_batch" | batch 2>/dev/null
            echo "Tareas enviadas a la cola (atq):"
            atq 2>/dev/null
            ;;

        e|E)
            uptime
            read -p "Ingrese minuto (0-59) para ejecutar 'uptime >> /tmp/up.log' cada hora: " min
            if [[ "$min" =~ ^[0-9]+$ ]] && [ "$min" -ge 0 ] && [ "$min" -le 59 ]; then
                (crontab -l 2>/dev/null; echo "$min * * * * uptime >> /tmp/up.log") | crontab -
                echo "Crontab actualizado."
            else
                echo "Error: Minuto inválido."
            fi
            ;;

        f|F)
            free -m -t
            echo "--- Ejecutando vmstat 2 3 ---"
            vmstat 2 3
            ;;

        g|G)
            sync
            echo "Caché sincronizada en disco."
            swapon -s
            ;;

        h|H)
            echo "Saliendo..."
            break
            ;;

        *)
            echo "Error: Opción incorrecta."
            ;;
    esac
    echo ""
done`,
    initialState: goHome,
    validationType: 'script', commands: ['echo', 'read', 'ps', 'kill', 'jobs', 'at', 'batch', 'atq', 'uptime', 'crontab', 'free', 'vmstat', 'sync', 'swapon'],
    scriptInput: [
      'a', 'pts/0',
      'b', '1234', '9',
      'c', 'sleep 30',
      'd', 'echo hola', 'echo chau',
      'e', '30',
      'f',
      'g',
      'h',
    ],
    expectedStdout: [
      'Señal -9 enviada a 1234.',
      'Iniciado en segundo plano con PID: 5001',
      'Tareas enviadas a la cola (atq):',
      'Crontab actualizado.',
      'Caché sincronizada en disco.',
      'Saliendo...',
    ],
  },

  // ============ MENU U7/U11 ============
  {
    id: 'var-u7', category: 'Variantes de parcial - Scripting', difficulty: 'difícil',
    instruction: 'Escribí el menú U7/U11: a) permisos simbólicos `u=rwx,g=rx,o=` a un archivo y `ls -l`; b) `lsattr` y alternar inmutable con `chattr +i/-i`; c) `chown`/`chgrp` (con `-R` si es directorio); d) crear usuario completo con `useradd -u -d -m -c -s -e` (sin duplicados); e) renombrar (`groupmod -n`) o eliminar (`groupdel`) un grupo; f) `groups` y `chsh -s` a una shell ejecutable; g) `passwd` de un usuario existente; h) salir. En b/c/d/e/f/g, ante un dato inválido se avisa y se vuelve al menú con `continue`. La validación recorre todas las opciones con datos válidos.',
    hint: 'El `2>/dev/null` y las redirecciones no van en estas opciones: el `continue` evita seguir tras un error de validación local.',
    solutionHint: `#!/bin/bash

while true
do
    echo "========================================="
    echo "   MENU U7 y U11: SEGURIDAD Y USUARIOS   "
    echo "========================================="
    echo "a. Aplicar permisos simbólicos (u=rwx,g=rx,o=) a archivo."
    echo "b. Ver atributos (lsattr) y alternar inmutable (chattr +/-i)."
    echo "c. Cambiar dueño (chown) y grupo (chgrp) de un elemento."
    echo "d. Crear usuario completo (useradd -u -d -c -s -e)."
    echo "e. Renombrar (groupmod -n) o eliminar grupo (groupdel)."
    echo "f. Ver mis grupos (groups) y cambiar shell (chsh)."
    echo "g. Cambiar contraseña de un usuario (passwd)."
    echo "h. Salir."
    echo "========================================="
    read -p "Ingrese su opción: " op

    case $op in
        a|A)
            read -p "Ingrese ruta del archivo: " arch
            if [ ! -f "$arch" ]; then
                echo "Error: Archivo inexistente."
                continue
            fi
            chmod u=rwx,g=rx,o= "$arch"
            ls -l "$arch"
            ;;

        b|B)
            read -p "Ingrese ruta del archivo: " arch
            if [ ! -f "$arch" ]; then
                echo "Error: Archivo inexistente."
                continue
            fi
            lsattr "$arch"
            read -p "¿Desea activar (+i) o desactivar (-i) inmutabilidad? (+/-): " acc
            if [ "$acc" = "+" ]; then
                chattr +i "$arch"
            elif [ "$acc" = "-" ]; then
                chattr -i "$arch"
            else
                echo "Error: Debe ingresar + o -."
                continue
            fi
            lsattr "$arch"
            ;;

        c|C)
            read -p "Ingrese ruta del archivo o directorio: " elem
            if [ ! -e "$elem" ]; then
                echo "Error: El elemento no existe."
                continue
            fi
            read -p "Ingrese nuevo dueño: " dueno
            read -p "Ingrese nuevo grupo: " grupo
            if [ -d "$elem" ]; then
                chown -R "$dueno" "$elem"
                chgrp -R "$grupo" "$elem"
            else
                chown "$dueno" "$elem"
                chgrp "$grupo" "$elem"
            fi
            ls -ld "$elem"
            ;;

        d|D)
            read -p "Nombre de usuario: " usu
            if grep -q "^$usu:" /etc/passwd; then
                echo "Error: El usuario ya existe."
                continue
            fi
            read -p "UID numérico (ej. 1500): " uid
            read -p "Comentario: " com
            read -p "Fecha de expiración (AAAA-MM-DD): " exp
            useradd -u "$uid" -d "/home/$usu" -m -c "$com" -s /bin/bash -e "$exp" "$usu"
            ;;

        e|E)
            read -p "Ingrese nombre del grupo existente: " grp
            if ! grep -q "^$grp:" /etc/group; then
                echo "Error: El grupo no existe."
                continue
            fi
            read -p "¿Renombrar (r) o Eliminar (e)?: " sub
            if [ "$sub" = "r" ]; then
                read -p "Nuevo nombre: " ngrp
                groupmod -n "$ngrp" "$grp"
            elif [ "$sub" = "e" ]; then
                groupdel "$grp"
            fi
            ;;

        f|F)
            echo "Grupos actuales: $(groups)"
            read -p "Ingrese ruta absoluta de nueva shell (ej. /bin/bash): " sh_ruta
            if [ -x "$sh_ruta" ]; then
                chsh -s "$sh_ruta"
            else
                echo "Error: Shell no válida."
            fi
            ;;

        g|G)
            read -p "Ingrese usuario para cambiar clave: " usu
            if grep -q "^$usu:" /etc/passwd; then
                passwd "$usu"
            else
                echo "Error: Usuario no encontrado."
            fi
            ;;

        h|H)
            echo "Saliendo..."
            break
            ;;

        *)
            echo "Error: Opción inválida."
            ;;
    esac
    echo ""
done`,
    initialState: goHome,
    validationType: 'script', commands: ['echo', 'read', 'chmod', 'ls', 'lsattr', 'chattr', 'chown', 'chgrp', 'useradd', 'groupmod', 'groupdel', 'groups', 'chsh', 'passwd'],
    scriptInput: [
      'a', '/home/usuario/notas.txt',
      'b', '/home/usuario/datos.txt', '+',
      'c', '/home/usuario/datos.txt', 'root', 'usuarios',
      'd', 'nuevo1', '1500', 'Usuario Nuevo', '2027-12-31',
      'e', 'alumnos10', 'r', 'alumnosX',
      'f', '/bin/bash',
      'g', 'usuario',
      'h',
    ],
    expectedStdout: [
      'notas.txt',
      'Grupos actuales:',
      'Saliendo...',
    ],
  },
  // ============ MENU U6 ============
  {
    id: 'var-u6', category: 'Variantes de parcial - Scripting', difficulty: 'difícil',
    instruction: 'Escribí el menú U6 (el script recibe sí o sí un directorio válido por parámetro y sale con 1 si no): a) líneas sin números de un archivo (`grep -vn "[0-9]"`); b) buscar patrones desde un archivo (`fgrep -f`) en el directorio parámetro; c) archivos más nuevos que uno dado (`find -maxdepth 2 -newer`); d) buscar por i-nodo (`find -inum`, validado numérico con `[[ =~ ]]`); e) ordenar `/etc/passwd` por UID inverso a un archivo de salida (`sort -t: -k3 -nr -o`); f) `cut -c 1-10` + `wc` de `/etc/passwd`; g) salir. La validación usa un directorio de práctica con archivos y un archivo de patrones; en d ingresa un texto no numérico para ver el error.',
    hint: 'El parámetro obligatorio se valida antes del menú: `[ $# -ne 1 ] || [ ! -d "$1" ]` y `exit 1`.',
    solutionHint: `#!/bin/bash

if [ $# -ne 1 ] || [ ! -d "$1" ]; then
    echo "Error: Debe ingresar un directorio válido como parámetro."
    exit 1
fi

dir="$1"

while true
do
    echo "========================================="
    echo "       MENU U6: FILTROS Y BUSQUEDAS      "
    echo "========================================="
    echo "a. Líneas sin números en un archivo (grep -vn '[0-9]')."
    echo "b. Buscar patrones desde un archivo (fgrep -f)."
    echo "c. Archivos más nuevos que uno dado (find -newer)."
    echo "d. Buscar archivo por número de i-nodo (find -inum)."
    echo "e. Ordenar /etc/passwd por UID inverso a archivo (sort -o)."
    echo "f. Cortar caracteres 1-10 (cut -c) y contar (wc)."
    echo "g. Salir."
    echo "========================================="
    read -p "Ingrese su opción: " op

    case $op in
        a|A)
            read -p "Ingrese ruta del archivo: " arch
            if [ ! -f "$arch" ]; then
                echo "Error: Archivo no encontrado."
                continue
            fi
            grep -vn "[0-9]" "$arch"
            ;;

        b|B)
            read -p "Ingrese ruta del archivo con los patrones a buscar: " pat
            if [ ! -f "$pat" ]; then
                echo "Error: Archivo de patrones inexistente."
                continue
            fi
            fgrep -f "$pat" "$dir"/* 2>/dev/null
            ;;

        c|C)
            read -p "Ingrese ruta del archivo de referencia: " ref
            if [ ! -e "$ref" ]; then
                echo "Error: El archivo de referencia no existe."
                continue
            fi
            find "$dir" -maxdepth 2 -type f -newer "$ref"
            ;;

        d|D)
            read -p "Ingrese el número de i-nodo (ej. 12345): " inodo
            if ! [[ "$inodo" =~ ^[0-9]+$ ]]; then
                echo "Error: El i-nodo debe ser numérico."
                continue
            fi
            find "$dir" -inum "$inodo"
            ;;

        e|E)
            sort -t ':' -k 3 -nr -o /tmp/usuarios_ordenados.txt /etc/passwd
            echo "Archivo generado en /tmp/usuarios_ordenados.txt (primeras 5 líneas):"
            head -n 5 /tmp/usuarios_ordenados.txt
            ;;

        f|F)
            cut -c 1-10 /etc/passwd | head -n 5
            echo "Estadísticas de /etc/passwd (líneas, palabras, caracteres):"
            wc -l -w -c /etc/passwd
            ;;

        g|G)
            echo "Saliendo..."
            break
            ;;

        *)
            echo "Error: Opción incorrecta."
            ;;
    esac
    echo ""
done`,
    initialState: (s: StoreType) => {
      goHome(s);
      s.createDir('/home/usuario/u6dir');
      s.createFile('/home/usuario/u6dir/a.txt', 'linea con root aqui\nsin patron util\notra linea\n');
      s.createFile('/home/usuario/u6dir/b.txt', 'nada que ver\n');
      s.createFile('/home/usuario/patrones.txt', 'root\n');
      s.createFile('/home/usuario/u6.txt', 'primera sin numeros\nsegunda 123 con numeros\ntercera sin numeros\n');
    },
    validationType: 'script', commands: ['echo', 'read', 'grep', 'fgrep', 'find', 'sort', 'head', 'cut', 'wc'],
    scriptArgs: ['/home/usuario/u6dir'],
    scriptInput: [
      'a', '/home/usuario/u6.txt',
      'b', '/home/usuario/patrones.txt',
      'c', '/home/usuario/u6.txt',
      'd', 'abc',
      'e',
      'f',
      'g',
    ],
    expectedStdout: [
      '1:primera sin numeros',
      'linea con root aqui',
      'Error: El i-nodo debe ser numérico.',
      'Archivo generado en /tmp/usuarios_ordenados.txt (primeras 5 líneas):',
      'Estadísticas de /etc/passwd (líneas, palabras, caracteres):',
      'Saliendo...',
    ],
  },

  // ============ MENU U3-U5 ============
  {
    id: 'var-u35', category: 'Variantes de parcial - Scripting', difficulty: 'difícil',
    instruction: 'Escribí el menú U3-U5 (recibe sí o sí un archivo regular por parámetro y sale con 1 si no): a) i-nodo del archivo y `pwd`; b) enlace duro y simbólico en `/tmp` (`ln -f`, `ln -sf` con `realpath`); c) dividir cada 10 líneas (`split`) y reunir con `cat`; d) comprimir con `gzip -9`, leer con `zcat` y descomprimir; e) `diff` y `cmp -l` con otro archivo; f) crear directorio temporal, copiar y borrar con `rm -r`; g) `cd` a un destino y listar ocultos; h) salir. Se ejecuta con `datos.txt`; la validación recorre todas las opciones (en e compara con `/etc/hosts`; en g va a `/tmp`).',
    hint: 'g) El `cd` adentro del script cambia el directorio de trabajo del script (y de la terminal simulada).',
    solutionHint: `#!/bin/bash

if [ $# -ne 1 ] || [ ! -f "$1" ]; then
    echo "Error: Debe pasar un archivo regular válido como primer parámetro."
    exit 1
fi

arch="$1"

while true
do
    echo "========================================="
    echo "   MENU U3-U5: ARCHIVOS Y COMPRESION     "
    echo "========================================="
    echo "a. Ver i-nodo del archivo y directorio actual (pwd)."
    echo "b. Crear enlace duro y simbólico en /tmp."
    echo "c. Dividir archivo cada 10 líneas (split) y unir (cat)."
    echo "d. Comprimir con gzip y leer sin descomprimir (zcat)."
    echo "e. Comparar con otro archivo (diff y cmp -l)."
    echo "f. Crear carpeta, copiar archivo y borrar recursivo (rm -r)."
    echo "g. Cambiar de directorio (cd) y listar ocultos (ls -a)."
    echo "h. Salir."
    echo "========================================="
    read -p "Ingrese su opción: " op

    case $op in
        a|A)
            echo "Directorio actual: $(pwd)"
            echo "Número de i-nodo y nombre:"
            ls -i "$arch"
            ;;

        b|B)
            ln -f "$arch" /tmp/enlace_duro
            ln -sf "$(realpath "$arch")" /tmp/enlace_simbolico
            ls -li /tmp/enlace_duro /tmp/enlace_simbolico
            ;;

        c|C)
            rm -f /tmp/parte_* /tmp/unido.txt
            split -l 10 "$arch" /tmp/parte_
            echo "Partes generadas:"
            ls /tmp/parte_*
            cat /tmp/parte_* >> /tmp/unido.txt
            echo "Archivo reunificado en /tmp/unido.txt ($(wc -l < /tmp/unido.txt) líneas)."
            ;;

        d|D)
            cp "$arch" /tmp/copia_temp
            gzip -f -9 /tmp/copia_temp
            echo "Contenido leído con zcat:"
            zcat /tmp/copia_temp.gz | head -n 5
            gunzip /tmp/copia_temp.gz
            rm -f /tmp/copia_temp
            ;;

        e|E)
            read -p "Ingrese ruta del segundo archivo a comparar: " arch2
            if [ ! -f "$arch2" ]; then
                echo "Error: El archivo '$arch2' no existe."
                continue
            fi
            echo "--- Salida de diff ---"
            diff "$arch" "$arch2"
            echo "--- Salida de cmp -l ---"
            cmp -l "$arch" "$arch2"
            ;;

        f|F)
            read -p "Ingrese nombre del directorio temporal a crear: " dtemp
            mkdir -p "$dtemp"
            cp "$arch" "$dtemp/"
            echo "Contenido copiado en '$dtemp'. Eliminando con rm -r..."
            rm -r "$dtemp"
            echo "Directorio eliminado."
            ;;

        g|G)
            read -p "Ingrese ruta destino para cd: " dest
            if [ ! -d "$dest" ]; then
                echo "Error: Directorio inexistente."
                continue
            fi
            cd "$dest"
            echo "Ahora en $(pwd). Archivos ocultos:"
            ls -a | grep "^\\."
            ;;

        h|H)
            echo "Saliendo..."
            break
            ;;

        *)
            echo "Error: Opción no válida."
            ;;
    esac
    echo ""
done`,
    initialState: goHome,
    validationType: 'script', commands: ['echo', 'read', 'pwd', 'ls', 'ln', 'realpath', 'rm', 'split', 'cat', 'wc', 'cp', 'gzip', 'zcat', 'head', 'gunzip', 'diff', 'cmp', 'mkdir', 'cd', 'grep'],
    scriptArgs: ['/home/usuario/datos.txt'],
    scriptInput: [
      'a',
      'b',
      'c',
      'd',
      'e', '/etc/hosts',
      'f', 'dirtemp_u35',
      'g', '/tmp',
      'h',
    ],
    expectedStdout: [
      'Directorio actual: /home/usuario',
      'enlace_duro',
      'Archivo reunificado en /tmp/unido.txt',
      'Contenido leído con zcat:',
      '--- Salida de diff ---',
      'Directorio eliminado.',
      'Ahora en /tmp. Archivos ocultos:',
      'Saliendo...',
    ],
  },

  // ============ MENU CARACTER ============
  {
    id: 'var-caracter', category: 'Variantes de parcial - Scripting', difficulty: 'medio',
    instruction: 'Escribí el menú corto: a) % entero de archivos especiales de carácter del primer parámetro (líneas de `ls -l` que empiezan con `c`; 0% si está vacío); b) espacio total en bytes (`du -sb`) de un directorio pedido por teclado (revalidado); c) salir. Se ejecuta con `/dev`; la validación prueba a, b con `/etc` y c.',
    hint: 'En `ls -l`, el primer carácter de cada línea es el tipo: `c`, `b`, `l`, `-`, `d`.',
    solutionHint: `#!/bin/bash

primero="$1"

while true
do
    echo "========================================="
    echo "                  MENU                   "
    echo "========================================="
    echo "a) Porcentaje entero de archivos especiales tipo carácter (1er parámetro)."
    echo "b) Espacio total en bytes (du -sb) de un directorio por teclado."
    echo "c) Salir del programa."
    echo "========================================="
    read -p "Ingrese su opción: " op

    case $op in
        a|A)
            if [ -z "$primero" ]; then
                echo "Error: No se recibió ningún parámetro posicional."
            elif [ ! -d "$primero" ]; then
                echo "Error: El primer parámetro '$primero' no es un directorio válido."
            else
                total=$(ls -l "$primero" | tail -n +2 | wc -l)
                if [ $total -eq 0 ]; then
                    echo "El directorio está vacío (0%)."
                else
                    caracter=$(ls -l "$primero" | grep "^c" | wc -l)
                    porcentaje=$((caracter * 100 / total))
                    echo "Porcentaje entero de archivos especiales tipo carácter: $porcentaje%"
                fi
            fi
            ;;

        b|B)
            read -p "Ingrese la ruta del directorio: " dir
            while [ ! -d "$dir" ]
            do
                echo "Error: El directorio '$dir' no existe."
                read -p "Ingrese nuevamente la ruta de un directorio existente: " dir
            done

            echo "Tamaño total en bytes de '$dir':"
            du -sb "$dir"
            ;;

        c|C)
            echo "Saliendo del programa..."
            break
            ;;

        *)
            echo "Error: Opción incorrecta."
            ;;
    esac
    echo ""
done`,
    initialState: goHome,
    validationType: 'script', commands: ['echo', 'read', 'ls', 'tail', 'wc', 'grep', 'du'],
    scriptArgs: ['/dev'],
    scriptInput: ['a', 'b', '/etc', 'c'],
    expectedStdout: [
      'Porcentaje entero de archivos especiales tipo carácter:',
      "Tamaño total en bytes de '/etc':",
      'Saliendo del programa...',
    ],
  },

  // ============ MENU >=0 ============
  {
    id: 'var-mayorigual0', category: 'Variantes de parcial - Scripting', difficulty: 'medio',
    instruction: 'Escribí el menú corto: a) mostrar los argumentos posicionales numéricos >= 0; b) informe `df` de un directorio pedido por teclado (revalidado); c) salir. Se ejecuta con `5`, `-3`, `0`, un texto y `7`; la validación prueba a (debe listar 5, 0 y 7), b con `/tmp` y c.',
    hint: 'Un argumento no numérico hace falso el `[ -ge 0 ]`, no debe abortar el script.',
    solutionHint: `#!/bin/bash

while true
do
    echo "========================================="
    echo "                  MENU                   "
    echo "========================================="
    echo "a) Procesar argumentos numéricos mayores o iguales que 0."
    echo "b) Informe de bloques usados, libres y % de un directorio."
    echo "c) Salir del programa."
    echo "========================================="
    read -p "Ingrese su opción: " op

    case $op in
        a|A)
            if [ $# -eq 0 ]; then
                echo "Error: No se recibió ningún parámetro posicional."
            else
                echo "Argumentos posicionales mayores o iguales que 0:"
                for num in "$@"
                do
                    if [ "$num" -ge 0 ]; then
                        echo "$num"
                    fi
                done
            fi
            ;;

        b|B)
            read -p "Ingrese la ruta del directorio: " dir
            while [ ! -d "$dir" ]
            do
                echo "Error: '$dir' no es un directorio válido."
                read -p "Ingrese nuevamente la ruta del directorio: " dir
            done

            echo "Informe de bloques para el sistema de archivos de '$dir':"
            df "$dir"
            ;;

        c|C)
            echo "Saliendo del programa..."
            break
            ;;

        *)
            echo "Error: Opción inválida."
            ;;
    esac
    echo ""
done`,
    initialState: goHome,
    validationType: 'script', commands: ['echo', 'read', 'df'],
    scriptArgs: ['5', '-3', '0', 'abc', '7'],
    scriptInput: ['a', 'b', '/tmp', 'c'],
    expectedStdout: [
      'Argumentos posicionales mayores o iguales que 0:',
      "Informe de bloques para el sistema de archivos de '/tmp':",
      'Saliendo del programa...',
    ],
  },

  // ============ MENU A DIRECTORIOS ============
  {
    id: 'var-dirargs', category: 'Variantes de parcial - Scripting', difficulty: 'medio',
    instruction: 'Escribí el menú corto con opciones en mayúscula: A) contar argumentos posicionales que son directorios existentes; B) espacio total de `/etc` (`du -s`, unidad por defecto); C) salir. Se ejecuta con `/etc`, `/tmp` y `/noexiste`; la validación prueba A (cuenta 2), B y C.',
    hint: 'Las opciones del case son `A)`, `B)`, `C)` en mayúscula: una minúscula cae en `*)`.',
    solutionHint: `#!/bin/bash

while true
do
    echo "========================================="
    echo "                  MENU                   "
    echo "========================================="
    echo "A) Contar argumentos posicionales que son directorios existentes."
    echo "B) Espacio total de disco de /etc (unidad por defecto)."
    echo "C) Salir del programa."
    echo "========================================="
    read -p "Ingrese su opción: " op

    case $op in
        A)
            if [ $# -eq 0 ]; then
                echo "Error: No se recibió ningún parámetro posicional."
            else
                cant_dir=0
                for arg in "$@"
                do
                    if [ -d "$arg" ]; then
                        cant_dir=$((cant_dir + 1))
                    fi
                done
                echo "Cantidad de argumentos que corresponden a directorios existentes: $cant_dir"
            fi
            ;;

        B)
            echo "Espacio total estimado de /etc (unidad por defecto):"
            du -s /etc
            ;;

        C)
            echo "Saliendo del programa..."
            break
            ;;

        *)
            echo "Error: Opción incorrecta."
            ;;
    esac
    echo ""
done`,
    initialState: goHome,
    validationType: 'script', commands: ['echo', 'read', 'du'],
    scriptArgs: ['/etc', '/tmp', '/noexiste'],
    scriptInput: ['A', 'B', 'C'],
    expectedStdout: [
      'Cantidad de argumentos que corresponden a directorios existentes: 2',
      'Espacio total estimado de /etc (unidad por defecto):',
      'Saliendo del programa...',
    ],
  },

  // ============ MENU BLOQUE ============
  {
    id: 'var-bloque', category: 'Variantes de parcial - Scripting', difficulty: 'medio',
    instruction: 'Escribí el menú corto: a) % entero de archivos especiales de bloque del primer parámetro (líneas de `ls -l` que empiezan con `b`; 0% si está vacío); b) espacio total legible (`du -sh`) de un directorio pedido por teclado (revalidado); c) salir. Se ejecuta con `/dev`; la validación prueba a, b con `/etc` y c.',
    hint: 'Igual que el de carácter pero buscando `^b`. En `/dev` hay de los dos tipos.',
    solutionHint: `#!/bin/bash

primero="$1"

while true
do
    echo "========================================="
    echo "                  MENU                   "
    echo "========================================="
    echo "a) Porcentaje entero de archivos especiales tipo bloque (1er parámetro)."
    echo "b) Espacio total en disco (formato legible) de un directorio por teclado."
    echo "c) Salir del programa."
    echo "========================================="
    read -p "Ingrese su opción: " op

    case $op in
        a|A)
            if [ -z "$primero" ]; then
                echo "Error: No se recibió ningún parámetro posicional."
            elif [ ! -d "$primero" ]; then
                echo "Error: El primer parámetro '$primero' no es un directorio válido."
            else
                total=$(ls -l "$primero" | tail -n +2 | wc -l)
                if [ $total -eq 0 ]; then
                    echo "El directorio está vacío (0%)."
                else
                    bloques=$(ls -l "$primero" | grep "^b" | wc -l)
                    porcentaje=$((bloques * 100 / total))
                    echo "Porcentaje entero de archivos especiales tipo bloque: $porcentaje%"
                fi
            fi
            ;;

        b|B)
            read -p "Ingrese la ruta del directorio: " dir
            while [ ! -d "$dir" ]
            do
                echo "Error: El directorio '$dir' no existe."
                read -p "Ingrese nuevamente la ruta de un directorio existente: " dir
            done

            echo "Tamaño total de '$dir':"
            du -sh "$dir"
            ;;

        c|C)
            echo "Saliendo del programa..."
            break
            ;;

        *)
            echo "Error: Opción incorrecta."
            ;;
    esac
    echo ""
done`,
    initialState: goHome,
    validationType: 'script', commands: ['echo', 'read', 'ls', 'tail', 'wc', 'grep', 'du'],
    scriptArgs: ['/dev'],
    scriptInput: ['a', 'b', '/etc', 'c'],
    expectedStdout: [
      'Porcentaje entero de archivos especiales tipo bloque:',
      "Tamaño total de '/etc':",
      'Saliendo del programa...',
    ],
  },
];
