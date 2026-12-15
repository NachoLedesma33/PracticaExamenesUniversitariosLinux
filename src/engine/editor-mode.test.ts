import { describe, it, expect, beforeEach } from 'vitest';
import { detectEditorCommand, resolveEditorTarget, editorTargetError } from './editor-mode';
import { executeCommand, getScriptFileForCommand } from './executor';
import { commandRegistry } from './commands/index';
import { useTerminalStore } from '../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('detectEditorCommand', () => {
  it('detects nano/vi/vim/gedit with a file', () => {
    expect(detectEditorCommand('nano script.sh')).toEqual({ isEditor: true, editor: 'nano', target: 'script.sh' });
    expect(detectEditorCommand('vi notas.txt')).toEqual({ isEditor: true, editor: 'vi', target: 'notas.txt' });
    expect(detectEditorCommand('vim /tmp/x.txt')).toEqual({ isEditor: true, editor: 'vim', target: '/tmp/x.txt' });
    expect(detectEditorCommand('gedit a.txt')).toEqual({ isEditor: true, editor: 'gedit', target: 'a.txt' });
  });

  it('editor without file keeps editor kind and no target', () => {
    expect(detectEditorCommand('nano')).toEqual({ isEditor: true, editor: 'nano', target: undefined });
  });

  it('does not detect other commands', () => {
    expect(detectEditorCommand('ls -l').isEditor).toBe(false);
    expect(detectEditorCommand('cat > archivo.txt').isEditor).toBe(false);
    expect(detectEditorCommand('echo nano').isEditor).toBe(false);
  });

  it('resolves relative and absolute targets', () => {
    expect(resolveEditorTarget('/home/usuario', 'script.sh')).toBe('/home/usuario/script.sh');
    expect(resolveEditorTarget('/home/usuario', '../tmp.txt')).toBe('/home/tmp.txt');
    expect(resolveEditorTarget('/home/usuario', '/etc/hosts')).toBe('/etc/hosts');
  });

  it('editors are registered commands', () => {
    for (const name of ['nano', 'vi', 'vim', 'gedit']) {
      expect(commandRegistry[name]?.name).toBe(name);
    }
  });
});

describe('script file execution realism', () => {
  const store = () => useTerminalStore.getState();
  const SCRIPT = '#!/bin/bash\nread -p "Nombre: " n\necho "Hola $n"\n';

  it('./script.sh without +x is permission denied (126)', () => {
    store().createFile('/home/usuario/prueba.sh', SCRIPT);
    expect(executeCommand('chmod a-x prueba.sh').exitCode).toBe(0);
    const r = executeCommand('./prueba.sh', { inputQueue: ['Ana'] });
    expect(r.exitCode).toBe(126);
    expect(r.stderr).toContain('Permiso denegado');
  });

  it('after chmod +x, ./script.sh runs and reads stdin', () => {
    store().createFile('/home/usuario/prueba.sh', SCRIPT);
    expect(executeCommand('chmod +x prueba.sh').exitCode).toBe(0);
    const r = executeCommand('./prueba.sh', { inputQueue: ['Ana'] });
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('Hola Ana');
  });

  it('bash and sh run the script without +x', () => {
    store().createFile('/home/usuario/prueba.sh', SCRIPT);
    expect(executeCommand('chmod a-x prueba.sh').exitCode).toBe(0);
    expect(executeCommand('bash prueba.sh', { inputQueue: ['Luis'] }).stdout).toContain('Hola Luis');
    expect(executeCommand('sh prueba.sh', { inputQueue: ['Luis'] }).stdout).toContain('Hola Luis');
  });

  it('direct execution with a foreign shebang fails (127)', () => {
    store().createFile('/home/usuario/py.sh', '#!/usr/bin/python3\nprint("hola")\n');
    executeCommand('chmod +x py.sh');
    const r = executeCommand('./py.sh');
    expect(r.exitCode).toBe(127);
    expect(r.stderr).toContain('intérprete no encontrado');
  });

  it('missing script reports not found (127)', () => {
    const a = executeCommand('./noexiste.sh');
    expect(a.exitCode).toBe(127);
    expect(a.stderr).toContain('No existe el archivo');
    const b = executeCommand('bash noexiste.sh');
    expect(b.exitCode).toBe(127);
    expect(b.stderr).toContain('No existe el archivo');
  });

  it('getScriptFileForCommand finds scripts (for stdin mode)', () => {
    store().createFile('/home/usuario/prueba.sh', SCRIPT);
    const ref = getScriptFileForCommand('./prueba.sh');
    expect(ref?.content).toContain('#!/bin/bash');
    expect(getScriptFileForCommand('ls')).toBeNull();
  });
});

describe('extensionless scripts and shell invocation', () => {
  const store = () => useTerminalStore.getState();
  const PLAIN = '#!/bin/bash\necho hola-mundo\n';

  it('sin extension: ./hola exige +x; sh hola y bash hola corren sin +x', () => {
    store().createFile('/home/usuario/hola', PLAIN);
    expect(executeCommand('./hola').exitCode).toBe(126);
    expect(executeCommand('sh hola').stdout).toContain('hola-mundo');
    expect(executeCommand('bash hola').stdout).toContain('hola-mundo');
    executeCommand('chmod +x hola');
    const r = executeCommand('./hola');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('hola-mundo');
  });

  it('bash con flags (-x) y -c', () => {
    store().createFile('/home/usuario/hola', PLAIN);
    expect(executeCommand('bash -x hola').stdout).toContain('hola-mundo');
    expect(executeCommand("bash -c 'echo directo'").stdout).toContain('directo');
  });

  it('source y . corren en la shell actual (persisten variables)', () => {
    store().createFile('/home/usuario/v.sh', 'MI_VAR=valor123\n');
    expect(executeCommand('source v.sh').exitCode).toBe(0);
    expect(store().shellVars?.MI_VAR).toBe('valor123');
    store().createFile('/home/usuario/v2.sh', 'OTRA_VAR=abc\n');
    expect(executeCommand('. v2.sh').exitCode).toBe(0);
    expect(store().shellVars?.OTRA_VAR).toBe('abc');
  });

  it('bash script dentro de un pipeline', () => {
    store().createFile('/home/usuario/hola', PLAIN);
    const r = executeCommand('bash hola | grep hola');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('hola-mundo');
  });

  it('errores claros: sh inexistente (127) y nombre pelado sin ./ (127)', () => {
    const a = executeCommand('sh noexiste');
    expect(a.exitCode).toBe(127);
    expect(a.stderr).toContain('No existe');
    expect(executeCommand('hola').exitCode).toBe(127);
  });
});

describe('editor save over the VFS', () => {
  it('createFile saves editor content and respects immutable attribute', () => {
    const store = useTerminalStore.getState();
    expect(store.createFile('/home/usuario/nuevo.txt', 'linea 1\n')).toBe(true);
    expect(store.readFile('/home/usuario/nuevo.txt')).toBe('linea 1\n');

    expect(executeCommand('chattr +i nuevo.txt').exitCode).toBe(0);
    expect(store.createFile('/home/usuario/nuevo.txt', 'otro\n')).toBe(false);
    expect(store.readFile('/home/usuario/nuevo.txt')).toBe('linea 1\n');
  });
});

describe('interactive menu scripts (while + read + case)', () => {
  const store = () => useTerminalStore.getState();
  const MENU = [
    '#!/bin/bash',
    'while true',
    'do',
    '    echo "========================================="',
    '    echo "       MENU - PROCESOS Y DISCO           "',
    '    echo "========================================="',
    '    read -p "Ingrese su opción: " op',
    '    case $op in',
    '        a|A)',
    '            echo "Top 5 procesos por consumo de memoria:"',
    '            ps aux --sort=-%mem | head -n 6',
    '            ;;',
    '        b|B)',
    '            read -p "Ingrese el PID del proceso a finalizar: " pid',
    '            if ! [[ "$pid" =~ ^[0-9]+$ ]]; then',
    '                echo "Error: El PID debe ser un número entero."',
    '                continue',
    '            fi',
    '            ;;',
    '        c|C)',
    '            echo "Estado del espacio en disco:"',
    '            df -h',
    '            ;;',
    '        e|E)',
    '            echo "Saliendo..."',
    '            break',
    '            ;;',
    '        *)',
    '            echo "Error: Opción no válida."',
    '            ;;',
    '    esac',
    '    echo ""',
    'done',
    '',
  ].join('\n');

  const count = (s: string, needle: string) => (s.match(new RegExp(needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) ?? []).length;

  it('opciones a y c se ejecutan; e sale', () => {
    store().createFile('/home/usuario/archivo', MENU);
    const a = executeCommand('sh archivo', { inputQueue: ['a', 'e'] });
    expect(a.stdout).toContain('Top 5 procesos por consumo de memoria:');
    expect(a.stdout).toContain('Saliendo...');
    expect(count(a.stdout, 'Opción no válida')).toBe(0);

    const c = executeCommand('sh archivo', { inputQueue: ['c', 'e'] });
    expect(c.stdout).toContain('Estado del espacio en disco:');
    expect(c.stdout).toContain('/dev/sda1');
    expect(c.stdout).toContain('Saliendo...');
  });

  it('rama b: PID invalido avisa y el menu continua hasta e', () => {
    store().createFile('/home/usuario/archivo', MENU);
    const r = executeCommand('sh archivo', { inputQueue: ['b', 'abc', 'e'] });
    expect(r.stdout).toContain('Error: El PID debe ser un número entero.');
    expect(r.stdout).toContain('Saliendo...');
  });

  it('sin entrada (EOF): no entra en loop infinito de invalidas', () => {
    store().createFile('/home/usuario/archivo', MENU);
    const r = executeCommand('sh archivo', { inputQueue: [] });
    expect(count(r.stdout, 'MENU - PROCESOS Y DISCO')).toBe(1);
    expect(count(r.stdout, 'Opción no válida')).toBe(1);
    expect(r.stdout.length).toBeLessThan(3000);
  });

  it('EOF despues de una opcion valida: corta sin repetir la accion', () => {
    store().createFile('/home/usuario/archivo', MENU);
    const r = executeCommand('sh archivo', { inputQueue: ['c'] });
    expect(count(r.stdout, 'Estado del espacio en disco:')).toBe(1);
    expect(count(r.stdout, 'Opción no válida')).toBe(1);
  });

  it('read en EOF devuelve exit 1; con linea devuelve 0', () => {
    store().createFile('/home/usuario/lee.sh', 'read -p "x: " v\necho "cod=$?"\n');
    expect(executeCommand('bash lee.sh', { inputQueue: [] }).stdout).toContain('cod=1');
    expect(executeCommand('bash lee.sh', { inputQueue: ['hola'] }).stdout).toContain('cod=0');
  });
});

describe('swap detection pipeline (script del usuario)', () => {
  it('free | grep | tr -s | cut dentro de $() detecta la Swap', () => {
    const store = useTerminalStore.getState();
    const script = [
      'swap_total=$(free -m | grep "^Swap:" | tr -s \' \' | cut -d \' \' -f 2)',
      'swap_libre=$(free -m | grep "^Swap:" | tr -s \' \' | cut -d \' \' -f 4)',
      'if [ -z "$swap_total" ] || [ "$swap_total" -eq 0 ]; then',
      '    echo "Aviso: El sistema no tiene memoria Swap asignada (0 MB)."',
      'else',
      '    porc_libre=$((swap_libre * 100 / swap_total))',
      '    echo "Swap Total: ${swap_total}MB | Swap Libre: ${swap_libre}MB | Libre: $porc_libre%"',
      'fi',
      '',
    ].join('\n');
    store.createFile('/home/usuario/swap.sh', script);
    const r = executeCommand('bash swap.sh');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('Swap Total: 2048MB | Swap Libre: 1592MB | Libre: 77%');
    expect(r.stdout).not.toContain('no tiene memoria Swap');
  });
});

describe('variante 11 completa (script del usuario)', () => {
  const scriptVariante11 = [
    '#!/bin/bash',
    'primero="$1"',
    'while true',
    'do',
    '    read -p "Ingrese su opción: " op',
    '    case $op in',
    '        a|A)',
    '            swap_total=$(free -m | grep "^Swap:" | tr -s \' \' | cut -d \' \' -f 2)',
    '            swap_libre=$(free -m | grep "^Swap:" | tr -s \' \' | cut -d \' \' -f 4)',
    '            if [ -z "$swap_total" ] || [ "$swap_total" -eq 0 ]; then',
    '                echo "Aviso: El sistema no tiene memoria Swap asignada (0 MB)."',
    '            else',
    '                porc_libre=$((swap_libre * 100 / swap_total))',
    '                echo "Swap Total: ${swap_total}MB | Swap Libre: ${swap_libre}MB | Libre: $porc_libre%"',
    '            fi',
    '            ;;',
    '        b|B)',
    '            if [ -z "$primero" ]; then',
    '                echo "Error: No se recibió ningún parámetro posicional."',
    '            elif [ ! -f "$primero" ]; then',
    '                echo "Error: El primer parámetro \'$primero\' no es un archivo regular."',
    '            else',
    '                inodo=$(ls -i "$primero" | tr -s \' \' | cut -d \' \' -f 1)',
    '                echo "Buscando en /tmp archivos con i-nodo $inodo:"',
    '                find /tmp -inum "$inodo" 2>/dev/null',
    '            fi',
    '            ;;',
    '        c|C)',
    '            read -p "Ingrese el nombre de usuario: " usu',
    '            while [ -z "$usu" ] || ! grep -q "^$usu:" /etc/passwd',
    '            do',
    '                echo "Error: El usuario \'$usu\' no existe."',
    '                read -p "Ingrese nuevamente el usuario: " usu',
    '            done',
    '            cant_proc=$(ps -u "$usu" --no-headers | wc -l)',
    '            echo "El usuario \'$usu\' tiene $cant_proc proceso(s) activo(s)."',
    '            ;;',
    '        d|D)',
    '            echo "Saliendo del programa..."',
    '            break',
    '            ;;',
    '        *)',
    '            echo "Error: Opción no válida."',
    '            ;;',
    '    esac',
    '    echo ""',
    'done',
    '',
  ].join('\n');

  it('sin parametro: opcion b ejecuta la primera validacion (-z), no el elif', () => {
    const store = useTerminalStore.getState();
    store.createFile('/home/usuario/variante11.sh', scriptVariante11);
    const r = executeCommand('bash variante11.sh', { inputQueue: ['b', 'c', '', 'usuario', 'a', 'd'] });
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('Error: No se recibió ningún parámetro posicional.');
    expect(r.stdout).not.toContain('no es un archivo regular');
    // opcion c: usuario vacio reintenta y luego cuenta procesos
    expect(r.stdout).toContain("Error: El usuario '' no existe.");
    expect(r.stdout).toContain("El usuario 'usuario' tiene");
    expect(r.stdout).toContain('proceso(s) activo(s).');
    // opcion a: swap detectada
    expect(r.stdout).toContain('Swap Total: 2048MB | Swap Libre: 1592MB | Libre: 77%');
  });

  it('con archivo existente: opcion b busca por i-nodo en /tmp', () => {
    const store = useTerminalStore.getState();
    store.createFile('/home/usuario/variante11.sh', scriptVariante11);
    store.createFile('/home/usuario/existe.txt', 'hola');
    const r = executeCommand('bash variante11.sh existe.txt', { inputQueue: ['b', 'd'] });
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('Buscando en /tmp archivos con i-nodo');
    expect(r.stdout).not.toContain('no es un archivo regular');
    expect(r.stdout).not.toContain('parámetro posicional');
  });

  it('F7 editorTargetError: nuevo OK; dir/ilegible/no-escribible/padre malo avisan antes de abrir', () => {
    const s = useTerminalStore.getState();
    const HOME = '/home/usuario';
    const err = (t: string) => editorTargetError('nano', HOME, t);

    expect(err('nuevo.txt')).toBeNull();

    s.createFile(`${HOME}/ok.txt`, 'hola\n');
    expect(err('ok.txt')).toBeNull();

    s.createDir(`${HOME}/carpeta`);
    expect(err('carpeta')).toContain('Es un directorio');

    s.createFile(`${HOME}/sinlectura.txt`, 'x');
    s.setNode(`${HOME}/sinlectura.txt`, { ...s.getNode(`${HOME}/sinlectura.txt`)!, permissions: { owner: 'usuario', group: 'usuarios', mode: '------' } });
    expect(err('sinlectura.txt')).toContain('Permission denied');

    s.createFile(`${HOME}/ajeno.txt`, 'x');
    s.setNode(`${HOME}/ajeno.txt`, { ...s.getNode(`${HOME}/ajeno.txt`)!, permissions: { owner: 'root', group: 'root', mode: 'r--r--r--' } });
    expect(err('ajeno.txt')).toContain('Permission denied');

    s.createDir(`${HOME}/rodir`);
    s.setNode(`${HOME}/rodir`, { ...s.getNode(`${HOME}/rodir`)!, permissions: { owner: 'root', group: 'root', mode: 'rwxr-xr-x' } });
    expect(err('rodir/nuevo.txt')).toContain('Permission denied');

    expect(err('/noexiste123/x.txt')).toContain('No existe el archivo o el directorio');
    expect(err('ok.txt/hijo')).toContain('No es un directorio');
  });

  it('[ -z "" ] y [ -n "$v" ] conservan el operando vacio entrecomillado', () => {
    const store = useTerminalStore.getState();
    store.createFile('/home/usuario/testz.sh', 'if [ -z "" ]; then\n  echo "vacio"\nfi\nv="x"\nif [ -n "$v" ]; then\n  echo "con-valor"\nfi\nif [ "$v" = "x" ]; then\n  echo "igual"\nfi\n');
    const r = executeCommand('bash testz.sh');
    expect(r.stdout).toContain('vacio');
    expect(r.stdout).toContain('con-valor');
    expect(r.stdout).toContain('igual');
  });
});
