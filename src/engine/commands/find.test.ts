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
    // El punto de partida no se evalúa a sí mismo (comportamiento histórico de find).
    expect(store.nodeExists(`${HOME}/arbol`)).toBe(true);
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
