import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

const HOME = '/home/usuario';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd(HOME);
});

describe('alias / unalias (Fase 4)', () => {
  it('~/.bashrc se aplica al primer comando: ll ya es ls -la', () => {
    expect(useTerminalStore.getState().shellAliases?.ll).toBeUndefined();
    executeCommand('pwd');
    expect(useTerminalStore.getState().shellAliases?.ll).toBe('ls -la');
  });

  it('ll ejecuta ls -la (incluye dotfiles y permisos)', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/visible.txt`, 'x');
    store.createFile(`${HOME}/.oculto`, 'x');
    const r = executeCommand('ll');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('visible.txt');
    expect(r.stdout).toContain('.oculto');
    expect(r.stdout).toContain('rw-');
  });

  it('definir, listar y consultar alias', () => {
    executeCommand("alias saludo='echo hola'");
    expect(executeCommand('saludo').stdout).toContain('hola');
    const list = executeCommand('alias');
    expect(list.stdout).toContain("alias saludo='echo hola'");
    expect(list.stdout).toContain("alias ll='ls -la'"); // del .bashrc
    const one = executeCommand('alias saludo');
    expect(one.stdout.trim()).toBe("alias saludo='echo hola'");
  });

  it('alias inexistente al consultar: exit 1', () => {
    const r = executeCommand('alias noexiste123');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('no encontrado');
  });

  it('alias como etapa de pipeline', () => {
    executeCommand("alias conteo='wc -l'");
    const r = executeCommand('echo uno | conteo');
    expect(r.stdout.trim()).toBe('1');
  });

  it('autorreferencia alias ls=ls -la no entra en bucle', () => {
    executeCommand("alias ls='ls -la'");
    const r = executeCommand('ls');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toMatch(/^[dl-]/m);
  });

  it('unalias elimina y luego el comando no existe', () => {
    executeCommand("alias temporal='echo tmp'");
    expect(executeCommand('temporal').stdout).toContain('tmp');
    expect(executeCommand('unalias temporal').exitCode).toBe(0);
    const gone = executeCommand('temporal');
    expect(gone.exitCode).toBe(127);
    expect(gone.stderr).toContain('comando no encontrado');
    expect(executeCommand('unalias temporal').exitCode).toBe(1);
  });

  it('unalias -a limpia todo (incluido ll del .bashrc)', () => {
    executeCommand('pwd'); // dispara el .bashrc
    expect(useTerminalStore.getState().shellAliases?.ll).toBeDefined();
    executeCommand('unalias -a');
    expect(useTerminalStore.getState().shellAliases).toEqual({});
  });

  it('alias definido con source funciona en la terminal', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/mis-alias.sh`, "alias desde-src='echo por-source'\n");
    executeCommand('source mis-alias.sh');
    expect(executeCommand('desde-src').stdout).toContain('por-source');
  });

  it('.bashrc editado antes del primer comando se aplica al arrancar', () => {
    const store = useTerminalStore.getState();
    const node = store.getNode(`${HOME}/.bashrc`);
    store.setNode(`${HOME}/.bashrc`, { ...node!, content: "alias zz='echo zig'\n" });
    expect(executeCommand('zz').stdout).toContain('zig');
  });
});
