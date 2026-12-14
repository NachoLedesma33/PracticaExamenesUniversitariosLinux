import { describe, it, expect, beforeEach } from 'vitest';
import { detectEditorCommand, resolveEditorTarget } from './editor-mode';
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
  const store = () => useTerminalStore.getState() as any;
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
  const store = () => useTerminalStore.getState() as any;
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
    const store = useTerminalStore.getState() as any;
    expect(store.createFile('/home/usuario/nuevo.txt', 'linea 1\n')).toBe(true);
    expect(store.readFile('/home/usuario/nuevo.txt')).toBe('linea 1\n');

    expect(executeCommand('chattr +i nuevo.txt').exitCode).toBe(0);
    expect(store.createFile('/home/usuario/nuevo.txt', 'otro\n')).toBe(false);
    expect(store.readFile('/home/usuario/nuevo.txt')).toBe('linea 1\n');
  });
});
