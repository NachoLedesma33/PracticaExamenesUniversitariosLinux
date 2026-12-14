import { describe, it, expect, beforeEach } from 'vitest';
import {
  createInteractiveSession,
  interactiveStep,
  interactiveAbort,
} from './interactive-session';
import { getScriptFileForCommand, directExecutionError, executeCommand } from './executor';
import { useTerminalStore } from '../store/useTerminalStore';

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

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

function menuSession() {
  const store = useTerminalStore.getState() as any;
  store.createFile('/home/usuario/archivo', MENU);
  const ref = getScriptFileForCommand('sh archivo')!;
  return createInteractiveSession('sh archivo', ref.scriptPathArg, ref.content ?? '', ref.args);
}

describe('interactive step-by-step execution', () => {
  it('primer paso: muestra el menu y pausa en el primer read', () => {
    const sess = menuSession();
    const step = interactiveStep(sess);
    expect(step.paused).toBe(true);
    expect(step.finished).toBe(false);
    expect(step.first).toBe(true);
    expect(step.delta).toContain('MENU - PROCESOS Y DISCO');
    expect(step.delta).toContain('Ingrese su opción:');
    expect(step.pausedPrompt).toContain('Ingrese su opción:');
  });

  it('cada respuesta avanza un paso en orden (c y luego e)', () => {
    const sess = menuSession();
    interactiveStep(sess);

    sess.inputs.push('c');
    const s2 = interactiveStep(sess);
    expect(s2.paused).toBe(true);
    expect(s2.first).toBe(false);
    expect(s2.delta).toContain('Estado del espacio en disco:');
    expect(s2.delta).toContain('/dev/sda1');
    expect(s2.delta).toContain('MENU - PROCESOS Y DISCO');
    expect(s2.delta).not.toContain('Saliendo...');

    sess.inputs.push('e');
    const s3 = interactiveStep(sess);
    expect(s3.finished).toBe(true);
    expect(s3.delta).toContain('Saliendo...');
    expect(s3.exitCode).toBe(0);
  });

  it('rama b: pausa dos veces (opcion y PID) y continue vuelve al prompt', () => {
    const sess = menuSession();
    interactiveStep(sess);

    sess.inputs.push('b');
    const s2 = interactiveStep(sess);
    expect(s2.paused).toBe(true);
    expect(s2.delta).toContain('Ingrese el PID del proceso a finalizar:');
    expect(s2.pausedPrompt).toContain('PID');

    sess.inputs.push('abc');
    const s3 = interactiveStep(sess);
    expect(s3.paused).toBe(true);
    expect(s3.delta).toContain('Error: El PID debe ser un número entero.');
    expect(s3.pausedPrompt).toContain('Ingrese su opción:');
  });

  it('Ctrl+D (finishInput): EOF termina sin loop de invalidas', () => {
    const sess = menuSession();
    interactiveStep(sess);
    const s = interactiveStep(sess, { finishInput: true });
    expect(s.finished).toBe(true);
    expect((s.delta.match(/Opción no válida/g) ?? []).length).toBe(1);
  });

  it('efectos secundarios: corren una sola vez al terminar (replay desde snapshot)', () => {
    const store = useTerminalStore.getState() as any;
    store.createFile(
      '/home/usuario/efecto.sh',
      'echo linea >> /home/usuario/salida.txt\nread -p "x: " v\necho "Listo $v"\n',
    );
    const ref = getScriptFileForCommand('bash efecto.sh')!;
    const sess = createInteractiveSession('bash efecto.sh', ref.scriptPathArg, ref.content ?? '', ref.args);

    interactiveStep(sess); // pausa en read
    sess.inputs.push('hola');
    const s2 = interactiveStep(sess); // segundo read -> EOF? no: termina
    expect(s2.finished).toBe(true);
    expect(s2.delta).toContain('Listo hola');
    expect(store.readFile('/home/usuario/salida.txt')).toBe('linea\n');
  });

  it('cancelar (Ctrl+C) descarta los efectos del script', () => {
    const store = useTerminalStore.getState() as any;
    store.createFile(
      '/home/usuario/efecto.sh',
      'echo linea >> /home/usuario/salida.txt\nread -p "x: " v\n',
    );
    const ref = getScriptFileForCommand('bash efecto.sh')!;
    const sess = createInteractiveSession('bash efecto.sh', ref.scriptPathArg, ref.content ?? '', ref.args);

    interactiveStep(sess);
    interactiveAbort(sess);
    expect(store.readFile('/home/usuario/salida.txt')).toBeNull();
  });

  it('las variables del script persisten al terminar', () => {
    const store = useTerminalStore.getState() as any;
    store.createFile(
      '/home/usuario/vars.sh',
      'MI_VAR=ok\nread -p "x: " v\necho "v=$v"\n',
    );
    const ref = getScriptFileForCommand('bash vars.sh')!;
    const sess = createInteractiveSession('bash vars.sh', ref.scriptPathArg, ref.content ?? '', ref.args);

    interactiveStep(sess);
    sess.inputs.push('dato');
    const s = interactiveStep(sess);
    expect(s.finished).toBe(true);
    expect((useTerminalStore.getState() as any).shellVars?.MI_VAR).toBe('ok');
  });

  it('directExecutionError bloquea ./script sin +x antes de la sesion', () => {
    const store = useTerminalStore.getState() as any;
    store.createFile('/home/usuario/prueba2.sh', '#!/bin/bash\nread -p "x: " v\necho $v\n');
    executeCommand('chmod a-x prueba2.sh');
    const ref = getScriptFileForCommand('./prueba2.sh')!;
    expect(directExecutionError(ref)?.exitCode).toBe(126);
    executeCommand('chmod +x prueba2.sh');
    expect(directExecutionError(ref)).toBeNull();
  });
});
