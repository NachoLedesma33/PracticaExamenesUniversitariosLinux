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

describe('xargs (Fase 5)', () => {
  it('agrega los ítems como argumentos (una sola invocación)', () => {
    const r = executeCommand("echo 'a b c' | xargs echo");
    expect(r.exitCode).toBe(0);
    expect(r.stdout.trim()).toBe('a b c');
  });

  it('sin comando ejecuta echo por defecto', () => {
    const r = executeCommand("echo 'a b' | xargs");
    expect(r.stdout.trim()).toBe('a b');
  });

  it('combina con find: lista los .txt encontrados', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/uno.txt`, '1\n');
    store.createFile(`${HOME}/dos.txt`, '2\n');
    store.createFile(`${HOME}/tres.log`, '3\n');
    const r = executeCommand("find . -name '*.txt' | xargs echo");
    expect(r.stdout).toContain('uno.txt');
    expect(r.stdout).toContain('dos.txt');
    expect(r.stdout).not.toContain('tres.log');
  });

  it('-n1: una invocación por ítem (pegado y separado)', () => {
    const a = executeCommand("echo 'a b' | xargs -n1 echo");
    expect(a.stdout.trim().split('\n')).toEqual(['a', 'b']);
    const b = executeCommand("echo 'a b' | xargs -n 1 echo");
    expect(b.stdout.trim().split('\n')).toEqual(['a', 'b']);
  });

  it('-I {} reemplaza en cada argumento', () => {
    const r = executeCommand("echo 'uno' | xargs -I {} echo {}.bak");
    expect(r.stdout.trim()).toBe('uno.bak');
  });

  it('-I {} con find + cp crea la copia por archivo', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/a.txt`, 'contenido a\n');
    const r = executeCommand("find . -name '*.txt' | xargs -I {} cp {} {}.bak");
    expect(r.exitCode).toBe(0);
    expect(store.readFile(`${HOME}/a.txt.bak`)).toBe('contenido a\n');
  });

  it('ítems con espacios entrecomillados llegan como un argumento', () => {
    const r = executeCommand("echo \"'a b' c\" | xargs -n1 echo");
    expect(r.stdout.trim().split('\n')).toEqual(['a b', 'c']);
  });

  it('-0: ítems separados por NUL (desde archivo)', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/items.bin`, 'a b\0c d\0');
    const r = executeCommand('xargs -0 -n1 echo < items.bin');
    expect(r.stdout.trim().split('\n')).toEqual(['a b', 'c d']);
  });

  it('-a lee los ítems desde un archivo', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/items.txt`, 'x y\n');
    const r = executeCommand('xargs -a items.txt echo');
    expect(r.stdout.trim()).toBe('x y');
  });

  it('-r no ejecuta con entrada vacía; sin -r ejecuta una vez', () => {
    const withR = executeCommand("find . -name 'nada*.xyz' | xargs -r echo hola");
    expect(withR.stdout).toBe('');
    expect(withR.exitCode).toBe(0);
    const withoutR = executeCommand("find . -name 'nada*.xyz' | xargs echo hola");
    expect(withoutR.stdout.trim()).toBe('hola');
  });

  it('-t muestra el comando en stderr', () => {
    const r = executeCommand("echo 'a b' | xargs -t echo");
    expect(r.stderr).toContain('echo a b');
    expect(r.stdout.trim()).toBe('a b');
  });

  it('reenvía las flags del comando interno (cat -n)', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/conlineas.txt`, 'primera\nsegunda\n');
    const r = executeCommand("echo 'conlineas.txt' | xargs cat -n");
    expect(r.stdout).toContain('1');
    expect(r.stdout).toContain('primera');
  });

  it('con flags del comando interno tras el nombre (ls -l vía find)', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/uno.txt`, '1\n');
    store.createFile(`${HOME}/dos.txt`, '2\n');
    const r = executeCommand("find . -name '*.txt' | xargs ls -l");
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('uno.txt');
    expect(r.stdout).toContain('dos.txt');
  });

  it('si el comando interno falla, xargs sale 123', () => {
    const r = executeCommand("echo 'noexiste123.txt' | xargs cat");
    expect(r.exitCode).toBe(123);
    expect(r.stderr).toContain('noexiste123.txt');
  });

  it('-I y -L son excluyentes: gana el último, con warning (GNU)', () => {
    const lWins = executeCommand("printf 'uno\\ndos\\ntres\\n' | xargs -I {} -L 2 echo");
    expect(lWins.stderr).toContain('mutually exclusive');
    expect(lWins.stderr).toContain('ignoring previous --replace value');
    expect(lWins.stdout.trim().split('\n')).toEqual(['uno dos', 'tres']);

    const iWins = executeCommand("printf 'uno\\ndos\\n' | xargs -L 2 -I {} echo {}.bak");
    expect(iWins.stderr).toContain('mutually exclusive');
    expect(iWins.stderr).toContain('ignoring previous --max-lines value');
    expect(iWins.stdout.trim().split('\n')).toEqual(['uno.bak', 'dos.bak']);
  });

  it('comando interno inexistente: 123 y mensaje', () => {
    const r = executeCommand("echo 'a' | xargs comando-que-no-existe-xyz");
    expect(r.exitCode).toBe(123);
    expect(r.stderr).toContain('comando no encontrado');
  });
});
