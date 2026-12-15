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

describe('grep (F3 errores por tipo)', () => {
  it('archivo inexistente: exit 2 + stderr ENOENT', () => {
    const r = executeCommand('grep hola /noexiste123.txt');
    expect(r.exitCode).toBe(2);
    expect(r.stdout).toBe('');
    expect(r.stderr).toContain('/noexiste123.txt');
    expect(r.stderr).toContain('No existe');
  });

  it('ENOTDIR (archivo/hijo): exit 2 + No es un directorio', () => {
    const r = executeCommand('grep hola /home/usuario/datos.txt/hijo');
    expect(r.exitCode).toBe(2);
    expect(r.stderr).toContain('No es un directorio');
  });

  it('directorio sin -r: exit 2 + Es un directorio', () => {
    const r = executeCommand('grep hola /home/usuario');
    expect(r.exitCode).toBe(2);
    expect(r.stderr).toContain('Es un directorio');
  });

  it('-r sobre directorio: busca recursivo y encuentra match', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/arbol`);
    store.createFile(`${HOME}/arbol/a.txt`, 'hola mundo\n');
    store.createFile(`${HOME}/arbol/b.txt`, 'nada\n');
    const r = executeCommand('grep -r hola /home/usuario/arbol');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('a.txt');
    expect(r.stdout).toContain('hola mundo');
  });

  it('-r sobre path inexistente: exit 2', () => {
    const r = executeCommand('grep -r hola /noexiste123');
    expect(r.exitCode).toBe(2);
    expect(r.stderr).toContain('/noexiste123');
  });

  it('-r mezcla archivo válido + inexistente: stdout del válido, stderr y exit 2', () => {
    const r = executeCommand('grep -r hola /home/usuario/datos.txt /noexiste123');
    expect(r.exitCode).toBe(2);
    expect(r.stdout).toContain('hola');
    expect(r.stderr).toContain('/noexiste123');
  });

  it('sin match: exit 1 (no 2)', () => {
    const r = executeCommand('grep ZZZZNOEXISTE /home/usuario/datos.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toBe('');
  });

  it('expresión regular inválida: exit 2', () => {
    const r = executeCommand('grep [ /home/usuario/datos.txt');
    expect(r.exitCode).toBe(2);
    expect(r.stderr.startsWith('grep:')).toBe(true);
  });

  it('-f con archivo de patrones inexistente: exit 2', () => {
    const r = executeCommand('grep -f /noexiste123.txt /home/usuario/datos.txt');
    expect(r.exitCode).toBe(2);
    expect(r.stderr).toContain('/noexiste123.txt');
  });

  it('sigue symlinks a archivo (enlace_datos del template)', () => {
    const r = executeCommand('grep hola enlace_datos');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('hola');
  });

  it('symlink colgante: exit 2 ENOENT, no match vacío silencioso', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/f.txt`, 'x\n');
    expect(executeCommand('ln -s /noexiste123.txt colgante').exitCode).toBe(0);
    const r = executeCommand('grep hola colgante');
    expect(r.exitCode).toBe(2);
    expect(r.stderr).toContain('No existe');
  });
});

describe('grep --color (Fase colores ANSI)', () => {
  const setup = () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/colores.txt`, 'hola mundo\nhola otra vez\notra linea\n');
    store.createFile(`${HOME}/otro.txt`, 'hola de nuevo\n');
  };

  it('en terminal ({color:true}) resalta cada match en rojo bold', () => {
    setup();
    const r = executeCommand('grep hola colores.txt', { color: true });
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('\x1b[01;31mhola\x1b[0m mundo');
    expect(r.stdout).toContain('\x1b[01;31mhola\x1b[0m otra vez');
    expect(r.stdout).not.toContain('otra linea');
  });

  it('sin contexto interactivo: salida plana exacta (default)', () => {
    setup();
    const r = executeCommand('grep hola colores.txt');
    expect(r.stdout).toBe('hola mundo\nhola otra vez\n');
  });

  it('--color=never gana incluso en terminal', () => {
    setup();
    const r = executeCommand('grep --color=never hola colores.txt', { color: true });
    expect(r.stdout).toBe('hola mundo\nhola otra vez\n');
  });

  it('en pipeline el auto no colorea; --color=always sí (fiel a GNU)', () => {
    setup();
    expect(executeCommand('grep hola colores.txt | cat', { color: true }).stdout).not.toContain('\x1b[');
    expect(executeCommand('grep --color=always hola colores.txt | cat').stdout).toContain('\x1b[01;31mhola\x1b[0m');
  });

  it('con -n y varios archivos: nombre magenta y número de línea cyan', () => {
    setup();
    const r = executeCommand('grep -n hola colores.txt otro.txt', { color: true });
    expect(r.stdout).toContain('\x1b[01;35mcolores.txt\x1b[0m:\x1b[01;36m1\x1b[0m:\x1b[01;31mhola\x1b[0m mundo');
    expect(r.stdout).toContain('\x1b[01;35motro.txt\x1b[0m:');
  });

  it('-i también resalta (flag global del regex)', () => {
    setup();
    const r = executeCommand('grep -i HOLA colores.txt', { color: true });
    expect(r.stdout).toContain('\x1b[01;31mhola\x1b[0m mundo');
  });
});
