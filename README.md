# PracticaExamenesUniversitariosLinux

Simulador de terminal Linux 100% local para practicar comandos, con ejercicios interactivos de exámenes universitarios. Además de los ejercicios guiados, soporta práctica libre realista: editores interactivos (`nano`, `vi`, `vim`, `gedit`), ejecución de scripts (`./script`, `sh`, `bash`, `source`) y menús paso a paso con `read`.

## Stack Tecnológico

| Herramienta | Versión | Propósito |
|---|---|---|
| **Vite** | 8.x | Build tool |
| **React** | 19.x | UI framework |
| **TypeScript** | 6.x | Lenguaje |
| **Zustand** | 5.x | Estado global (5 slices) |
| **Tailwind CSS** | 4.x | Estilos utilitarios |
| **lucide-react** | 1.x | Iconos |
| **Vitest** | 4.x | Tests (1296, incluye auditoría de totalidad de ejercicios y guardia anti-duplicados) |

## Características

### Motor de Terminal
- **Parser** de comandos con soporte de pipes (`|`), redirección (`>`, `>>`), flags cortos y largos, comillas, globbing con comillas parciales y expansión de variables (`$VAR`, `$((...))`, `$?`, `$#`, `$@`)
- **Executor** de pipelines: encadena comandos, propaga exit codes, aplica redirecciones al VFS; subshells `(...) | cmd`, `&&`/`||` y jobs en background (`&`, `$!`)
- **126 comandos simulados** (129 nombres invocables contando alias) con la misma firma `execute(args, flags, stdin?)`, cada uno con página `man`/`help`
- **Tab completion** de rutas VFS (hasta 12 sugerencias)
- **Modo captura** para `cat > archivo` (Ctrl+D para finalizar)
- **Historial** navegable con flechas arriba/abajo

### Ejecución de scripts (práctica libre)
- Intérprete bash sobre el VFS: `if/while/until/for/case/select`, funciones, `read` (simple y múltiple), `test`/`[ ]`/`[[ ]]` con precedencia real (`!` > `-a`/`&&` > `-o`/`||`), `declare -i/-r`, `set -e/-x/-u`, aritmética
- `./script.sh` exige permiso `+x` (si no, error 126) y shebang `bash`/`sh`/`env` (si no, 127); `sh`/`bash script` corren sin `+x` y aceptan cualquier nombre; `bash -c '...'`; `source`/`.` persisten variables en la sesión
- Ejecución interactiva paso a paso: los `read` se responden en la terminal en orden (primero se muestra el menú, después pide la opción); Ctrl+C aborta y restaura el estado, Ctrl+D actúa como EOF

### Editores interactivos
- `nano`, `vi`, `vim` y `gedit` abren un overlay sobre el VFS real: crear/editar archivos y guardar (respeta atributos como `chattr +i`)
- Al guardar, los ejercicios basados en estado se revalidan automáticamente

### Sistema de Archivos Virtual (VFS)
- Árbol JSON mutable con 60 directorios, 162 archivos regulares y enlaces/dispositivos/FIFO/socket de ejemplo
- Estructura realista poblada: `/home`, `/etc`, `/bin`, `/dev`, `/var` (log, spool, cache), `/tmp`, `/mnt`, `/media`, `/opt`, `/proc`, `/root`, `/usr`, `/boot`, `/srv`, `/run`, `/sys`
- Archivos con permisos, dueño, grupo, i-nodo (enlaces duros reales), timestamps, atributos (`chattr`/`lsattr`) y contenido
- Operaciones: crear, leer, escribir, eliminar, copiar, mover
- Persistencia en `localStorage`: el VFS sobrevive recargas (`resetfs` restaura el template inicial). El progreso de ejercicios (`challengeResults`) vive solo en memoria

### Motor de Validación de Ejercicios
- **5 modos**: `command` (regex/coincidencia exacta), `state` (predicado sobre VFS), `both`, `text` (fuzzy matching 60%) y `script` (ejecuta el script enviado y chequea salida, exit code y consumo de `read`)
- Revalidación automática de ejercicios basados en estado (al ejecutar comandos y al guardar desde un editor)
- `recordAttempt()` con contador de intentos y seguimiento de errores
- Auditoría permanente (`all-challenges.test.ts`): la solución de cada uno de los 440 ejercicios completa su validación desde su estado inicial
- Guardia anti-duplicados (`no-duplicate-challenges.test.ts`): ids únicos, ninguna consigna repetida (normalizada) y ninguna solución de texto sustantiva repetida en todo el banco. Los drills deliberados (mismo template, distinto parámetro) no comparten consigna ni solución completa

### Comandos Implementados

| Categoría | Comandos |
|---|---|
| **Navegación** | `cd`, `pwd`, `login`, `logout` |
| **Listado** | `ls` (`-l`, `-a`, `-i`, `-R`, `-t`, `-S`, `-r`) |
| **Archivos** | `touch`, `mkdir` (`-p`), `cp` (`-r`), `mv`, `rm` (`-rf`), `rmdir`, `split` |
| **Visualización** | `cat` (`-n`), `head` (`-n`), `tail` (`-n`), `less`, `more` (`-N`), `wc` (`-lcw`) |
| **Filtros** | `grep`/`egrep`/`fgrep` (`-icvr`), `sort` (`-r`, `-k`), `uniq`, `cut` (`-d`, `-f`), `tr`, `awk`, `tee` (`-a`), `diff`, `cmp` |
| **Permisos** | `chmod` (numérico/simbólico/SUID/SGID/sticky), `chown`, `chgrp`, `umask`, `lsattr`, `chattr` |
| **Usuarios/Grupos/Sesión** | `useradd`/`adduser` (`-u`, `-g`), `userdel`, `usermod` (`-l`), `groupadd` (`-g`), `groupmod` (`-n`), `groupdel`, `newgrp`, `groups`, `id`, `whoami`, `who`, `finger`, `passwd`, `chsh`, `wall`, `rwall`, `write`, `mesg`, `mail` |
| **Procesos** | `ps` (`-e`, `-f`, `-r`, `-p`), `kill` (`-9`, `-19`, `-18`), `top`, `nice`, `renice`, `jobs`, `bg`, `fg`, `sleep` |
| **Sistema** | `df` (`-h`, `-i`, `-m`), `du` (`-h`, `-s`, `-b`, `--max-depth`), `free` (`-mst`), `vmstat`, `date`, `cal`, `quota`, `which`, `uptime`, `sync`, `fdisk`, `mke2fs`, `realpath` |
| **Montaje** | `mount`, `umount` |
| **Swap** | `dd`, `mkswap`, `swapon`, `swapoff` |
| **Compresión** | `tar` (cvf/tvf/xvf), `gzip`, `gunzip`, `zcat`, `compress`, `uncompress`, `zip`, `unzip` |
| **Planificación** | `at`, `atq`, `atrm`, `batch`, `cron`, `crontab` (`-l`, `-e`, `-r`, `-` desde stdin) |
| **Impresión** | `lpr`, `lpq`, `lprm`, `lpc`, `lpstat` |
| **Variables/Shell** | `env`, `export`, `set`, `read`, `echo`, `printf`, `test`, `[`, `bash`, `sh`, `source`, `.` |
| **Utilidades** | `clear`, `history`, `man`, `help`, `exit`, `shutdown` |
| **Editores** | `nano`, `vi`, `vim`, `gedit` (interactivos, sobre el VFS) |
| **Redirección** | `>`, `>>`, `\|` (pipes), `cat >` (captura multilínea) |
| **Búsqueda** | `find` (`-name`, `-type`, `-perm`, `-exec`) |
| **Enlaces** | `ln` (duros y simbólicos `-s`) |

### Ejercicios Incorporados (440 total)

| Fuente | Cantidad | Temas |
|---|---|---|
| **Base** (`challenges.ts`) | 54 | Navegación, listado, archivos, visualización, búsqueda, redirección, permisos, comodines, avanzados |
| **PARCIAL 1** (`parcial1.ts`) | 102 | FileSystem, filtros/pipes, enlaces, permisos (SUID/SGID/sticky), compresión (tar/gzip), teoría |
| **PARCIAL 2** (`parcial2.ts`) | 97 | Procesos (PID/prioridades/foreground-background), control de trabajos, planificación (crontab), monitoreo (vmstat/free), shell scripting |
| **PARCIAL 3** (`parcial3.ts`) | 67 | Sistemas de archivos (df/du/mount/fstab), usuarios/grupos, variables de entorno, swap, shell scripting avanzado, editor vi |
| **Finales** (`final.ts`) | 16 | Scripts con menú (backup, monitoreo, usuarios, logs, permisos, procesos, cron), teoría y comandos |
| **Auditoría** (`auditoria.ts`) | 82 | Matriz U2–U13: sesión y procesos, permisos, scripting, memoria/discos/impresión, usuarios y comunicación, seguridad |
| **Variantes** (`variantes.ts`) | 22 | Scripts de examen U1–U13: menús con `read`, condicionales, loops, `case`, filtros y pipelines (validación tipo `script`) |

Por tipo de validación: 137 `command`, 172 `text`, 86 `state`, 36 `script`, 9 `both` (57 categorías).

Cada ejercicio incluye: instrucción, pista, hint de solución, validación, categoría y dificultad (fácil/medio/difícil).

### Importación de Ejercicios
- Drag & drop de archivos `.md` o `.json`
- Parseo automático de formato Markdown (`# Categoría` / `## Instrucción` / ` ```solución``` `)
- Parseo de JSON con mapeo flexible de campos
- Detección automática de comandos y dificultad
- Evita duplicados por ID

### Interfaz de Usuario
- **Layout de 3 paneles**: Sidebar (ejercicios) | Terminal (principal) | Explorador VFS + Inspector
- **Acordeón de categorías**: agrupado por categoría (PARCIAL 1/2/3, Finales, Auditoría, Variantes, base), expandible con barras de progreso
- **Banner de ejercicio activo**: instrucción, badge de dificultad, estado de completado, hint colapsable, textarea para ejercicios teóricos
- **Terminal**: prompt `user@hostname:~/path$`, output scrolleable con entradas animadas
- **Inspector de i-nodos**: permisos, dueño, grupo, tamaño, vista previa del contenido
- **Barra de búsqueda** y filtro por subcategoría
- **Tema claro/oscuro**: sistema completo de CSS custom properties que se intercambian según la clase `.dark`

### Temas (Claro / Oscuro)
- **`:root`**: variables para modo claro (sidebar, cards, banners, terminal, badges, inputs)
- **`.dark`**: override de todas las variables para modo oscuro
- Clases utilitarias: `sidebar-fg`, `card-bg`, `banner-bg`, `badge-success-*`, `term-*`, etc.
- Terminal adaptable: fondo blanco/texto oscuro en modo claro, negro/texto claro en modo oscuro

### Estado Global (Zustand — 5 slices)
- **FSSlice**: Sistema de archivos virtual (get/set/remove/copy/move nodes), persistencia en localStorage
- **SessionSlice**: Directorio actual, usuario, hostname, variables de shell, mounts, colas de impresión/`at`, buzones y confirmaciones pendientes
- **HistorySlice**: Historial de comandos, navegación con flechas
- **ChallengeSlice**: Ejercicios activos, resultados, progreso, importación
- **UISlice**: Tema, paneles toggleables, layout, nodo seleccionado, sesión de editor interactivo

## Documentación

La documentación completa del proyecto vive en [`docs/`](docs/00-INDICE.md) — el índice enlaza arquitectura, motor de terminal, validación, VFS, catálogo de comandos y ejercicios, testing, deploy y la guía del desarrollador.

## Scripts

```bash
npm run dev      # Inicia servidor de desarrollo (Vite, puerto 5173)
npm run build    # Compila para producción (tsc -b + vite build)
npm run preview  # Previsualiza build producción
npm run lint     # ESLint
npm test         # Tests (Vitest, corrida completa)
npx tsc --noEmit # Typecheck rápido (el build usa tsc -b, más estricto)
```

## Comandos Rápidos

- `help` — Lista de comandos disponibles
- `man <comando>` — Página de manual completa (sinopsis, opciones, ejemplos)
- `reset` — Limpia la terminal
- `resetfs` — Restaura el VFS a valores iniciales

## Licencia

Proyecto privado con fines educativos.
