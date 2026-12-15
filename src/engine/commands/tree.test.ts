import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

const HOME = '/home/usuario';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd(HOME);
  store.createDir(`${HOME}/arbol`);
  store.createDir(`${HOME}/arbol/sub`);
  store.createFile(`${HOME}/arbol/a.txt`, 'a');
  store.createFile(`${HOME}/arbol/z.txt`, 'z');
  store.createFile(`${HOME}/arbol/sub/b.txt`, 'b');
});

describe('tree', () => {
  it('dibuja el árbol con conectores y resumen', () => {
    const r = executeCommand('tree arbol');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('arbol\n├── a.txt\n├── sub\n│   └── b.txt\n└── z.txt\n');
    expect(r.stdout).toContain('1 directorio, 3 archivos');
  });

  it('oculta los dotfiles sin -a; -a los muestra', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/arbol/.oculto`, 'x');
    expect(executeCommand('tree arbol').stdout).not.toContain('.oculto');
    expect(executeCommand('tree -a arbol').stdout).toContain('.oculto');
  });

  it('-L 1 no baja del primer nivel', () => {
    const r = executeCommand('tree -L 1 arbol');
    expect(r.stdout).toContain('sub');
    expect(r.stdout).not.toContain('b.txt');
  });

  it('-d solo lista directorios', () => {
    const r = executeCommand('tree -d arbol');
    expect(r.stdout).toContain('sub');
    expect(r.stdout).not.toContain('a.txt');
    expect(r.stdout).toContain('1 directorio, 0 archivos');
  });

  it('un archivo como raíz se imprime solo', () => {
    const r = executeCommand('tree arbol/a.txt');
    expect(r.stdout).toContain('arbol/a.txt');
    expect(r.stdout).toContain('0 directorios, 1 archivo');
  });

  it('sin argumentos: raíz "." sobre el cwd', () => {
    const store = useTerminalStore.getState();
    store.setCwd(`${HOME}/arbol`);
    const r = executeCommand('tree');
    expect(r.stdout).toContain('.\n');
    expect(r.stdout).toContain('b.txt');
  });

  it('inexistente: exit 1', () => {
    const r = executeCommand('tree noexiste123');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('noexiste123');
  });
});
