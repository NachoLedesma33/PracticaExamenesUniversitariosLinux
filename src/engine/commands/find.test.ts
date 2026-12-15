import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('find (F2 errores honestos)', () => {
  it('path absoluto inexistente: exit 1 + stderr, sin salida', () => {
    const r = executeCommand('find /noexiste123 -name x');
    expect(r.exitCode).toBe(1);
    expect(r.stdout).toBe('');
    expect(r.stderr).toContain('/noexiste123');
  });

  it('path relativo inexistente: exit 1 + stderr, no busca en cwd', () => {
    const r = executeCommand('find noexiste123 -name notas.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stdout).not.toContain('notas.txt');
    expect(r.stderr).toContain('noexiste123');
  });

  it('path válido sigue funcionando', () => {
    const r = executeCommand('find /home/usuario -name notas.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('notas.txt');
  });

  it('mezcla válido + inexistente: busca en el válido, exit 1 con stderr', () => {
    const r = executeCommand('find /home/usuario /noexiste123 -name notas.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stdout).toContain('notas.txt');
    expect(r.stderr).toContain('/noexiste123');
  });
});

describe('find -delete (Fase 5)', () => {
  const HOME = '/home/usuario';

  it('elimina los archivos que coinciden y no los lista', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/a.tmp`, 'a');
    store.createFile(`${HOME}/b.tmp`, 'b');
    store.createFile(`${HOME}/c.txt`, 'c');
    const r = executeCommand("find . -name '*.tmp' -delete");
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('');
    expect(store.nodeExists(`${HOME}/a.tmp`)).toBe(false);
    expect(store.nodeExists(`${HOME}/b.tmp`)).toBe(false);
    expect(store.nodeExists(`${HOME}/c.txt`)).toBe(true);
  });

  it('implica profundidad: borra primero lo de adentro y luego el subdirectorio', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/arbol`);
    store.createDir(`${HOME}/arbol/sub`);
    store.createFile(`${HOME}/arbol/sub/y.txt`, 'y');
    store.createFile(`${HOME}/arbol/x.txt`, 'x');
    const r = executeCommand('find arbol -delete');
    expect(r.exitCode).toBe(0);
    expect(store.nodeExists(`${HOME}/arbol/sub/y.txt`)).toBe(false);
    expect(store.nodeExists(`${HOME}/arbol/x.txt`)).toBe(false);
    expect(store.nodeExists(`${HOME}/arbol/sub`)).toBe(false);
    // GNU: el punto de partida también se evalúa (y quedó vacío: se elimina).
    expect(store.nodeExists(`${HOME}/arbol`)).toBe(false);
  });

  it('con -print muestra lo que elimina', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/a.tmp`, 'a');
    const r = executeCommand("find . -name '*.tmp' -print -delete");
    expect(r.stdout).toContain('a.tmp');
    expect(store.nodeExists(`${HOME}/a.tmp`)).toBe(false);
  });

  it('directorio con contenido que no coincide: error y no borra', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/lleno`);
    store.createFile(`${HOME}/lleno/queda.txt`, 'q');
    const r = executeCommand("find . -type d -name lleno -delete");
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('no está vacío');
    expect(store.nodeExists(`${HOME}/lleno`)).toBe(true);
    expect(store.nodeExists(`${HOME}/lleno/queda.txt`)).toBe(true);
  });

  it('path inexistente con -delete: exit 1 sin borrar nada', () => {
    const r = executeCommand("find /noexiste123 -name x -delete");
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('/noexiste123');
  });
});

describe('find esquinas GNU (punto 4)', () => {
  const HOME = '/home/usuario';

  it('el punto de partida se evalúa a sí mismo (profundidad 0)', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/arbol`);
    store.createDir(`${HOME}/arbol/sub`);
    store.createFile(`${HOME}/arbol/x.txt`, 'x');
    const dirs = executeCommand('find arbol -type d');
    expect(dirs.stdout.split('\n')).toContain(`${HOME}/arbol`);
    expect(dirs.stdout.split('\n')).toContain(`${HOME}/arbol/sub`);
    expect(dirs.stdout).not.toContain('x.txt');
    const zero = executeCommand('find arbol -maxdepth 0');
    expect(zero.stdout.trim()).toBe(`${HOME}/arbol`);
  });

  it('archivo como punto de partida: solo sale si matchea', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/fichero.txt`, 'x');
    expect(executeCommand('find fichero.txt').stdout).toContain('fichero.txt');
    const r = executeCommand("find fichero.txt -name 'otra*'");
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('');
  });

  it('-o general: unión de ramas con cualquier test, en orden de recorrido', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/d`);
    store.createFile(`${HOME}/d/a.txt`, 'x');
    store.createFile(`${HOME}/d/b.log`, 'x');
    store.createFile(`${HOME}/d/c.txt`, 'x');
    const byName = executeCommand("find d -name '*.txt' -o -name '*.log'");
    expect(byName.stdout.trim().split('\n')).toEqual([`${HOME}/d/a.txt`, `${HOME}/d/b.log`, `${HOME}/d/c.txt`]);
    const mixed = executeCommand("find d -name '*.txt' -o -type d");
    expect(mixed.stdout).toContain(`${HOME}/d\n`);
    expect(mixed.stdout).toContain('a.txt');
    expect(mixed.stdout).not.toContain('b.log');
  });

  it('-o con -type a ambos lados (caso auditoría)', () => {
    const r = executeCommand('find . -type d -o -type f -name notas.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('notas.txt');
  });
});
