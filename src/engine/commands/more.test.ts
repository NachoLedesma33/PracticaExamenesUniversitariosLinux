import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

const HOME = '/home/usuario';

function crearLargo(n: number) {
  const lines = Array.from({ length: n }, (_, i) => `linea${i + 1}`);
  useTerminalStore.getState().createFile(`${HOME}/largo.txt`, lines.join('\n') + '\n');
}

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd(HOME);
});

describe('more', () => {
  it('archivo corto: muestra todo sin marcador de paginación', () => {
    useTerminalStore.getState().createFile(`${HOME}/a.txt`, 'uno\ndos\ntres\n');
    const r = executeCommand('more a.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('uno');
    expect(r.stdout).toContain('tres');
    expect(r.stdout).not.toContain('--Más--');
  });

  it('pagina: con N líneas por página avisa las restantes', () => {
    crearLargo(25);
    const r = executeCommand('more 5 largo.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('linea1');
    expect(r.stdout).toContain('linea5');
    expect(r.stdout).not.toContain('linea6');
    expect(r.stdout).toContain('--Más--');
  });

  it('+N empieza en esa línea', () => {
    crearLargo(10);
    const r = executeCommand('more +8 largo.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).not.toContain('linea7');
    expect(r.stdout).toContain('linea8');
    expect(r.stdout).toContain('linea10');
  });

  it('sigue symlinks: muestra el contenido del destino', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/real.txt`, 'contenido real\n');
    executeCommand('ln -s real.txt enlace.txt');
    const r = executeCommand('more enlace.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('contenido real');
  });

  it('inexistente: exit 1 con salida simulada', () => {
    const r = executeCommand('more nope.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('no se puede abrir');
    expect(r.simulatedOutput).toContain('Pero si existiera');
  });

  it('directorio y sin lectura dan error honesto', () => {
    const s = useTerminalStore.getState();
    s.createDir(`${HOME}/carpeta`);
    expect(executeCommand('more carpeta').stderr).toContain('Es un directorio');

    s.createFile(`${HOME}/secreto.txt`, 'x');
    s.setNode(`${HOME}/secreto.txt`, { ...s.getNode(`${HOME}/secreto.txt`)!, permissions: { owner: 'usuario', group: 'usuarios', mode: '------' } });
    const r = executeCommand('more secreto.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Permission denied');
  });

  it('por pipe pagina el stdin', () => {
    const r = executeCommand('echo hola | more');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('hola');
  });
});
