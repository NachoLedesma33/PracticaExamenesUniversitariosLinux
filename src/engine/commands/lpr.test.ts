import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

const HOME = '/home/usuario';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd(HOME);
  store.createFile(`${HOME}/informe.txt`, 'Informe para imprimir\n');
});

describe('lpr/lpq/lprm/lpc', () => {
  it('lpr encola el trabajo (id 1, impresora lp por defecto)', () => {
    const r = executeCommand('lpr informe.txt');
    expect(r.exitCode).toBe(0);
    const q = useTerminalStore.getState().printQueue ?? [];
    expect(q).toHaveLength(1);
    expect(q[0].id).toBe(1);
    expect(q[0].printer).toBe('lp');
    expect(q[0].file).toBe('informe.txt');
    expect(q[0].user).toBe('usuario');
  });

  it('lpr -P impresora usa esa impresora', () => {
    expect(executeCommand('lpr -P laser informe.txt').exitCode).toBe(0);
    const q = useTerminalStore.getState().printQueue ?? [];
    expect(q[0].printer).toBe('laser');
  });

  it('lpq vacío avisa y con trabajo lo lista', () => {
    expect(executeCommand('lpq').stdout).toContain('no hay trabajos');
    executeCommand('lpr informe.txt');
    const r = executeCommand('lpq');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('informe.txt');
  });

  it('lprm <id> cancela el trabajo; id inexistente da error', () => {
    executeCommand('lpr informe.txt');
    expect(executeCommand('lprm 99').exitCode).toBe(1);
    expect(executeCommand('lprm 99').stderr).toContain('inexistente');
    expect(executeCommand('lprm 1').exitCode).toBe(0);
    expect(useTerminalStore.getState().printQueue ?? []).toHaveLength(0);
  });

  it('lprm - limpia toda la cola', () => {
    executeCommand('lpr informe.txt');
    executeCommand('lpr informe.txt');
    expect(useTerminalStore.getState().printQueue?.length).toBe(2);
    expect(executeCommand('lprm -').exitCode).toBe(0);
    expect(useTerminalStore.getState().printQueue ?? []).toHaveLength(0);
  });

  it('lprm sin id: exit 1', () => {
    expect(executeCommand('lprm').exitCode).toBe(1);
    expect(executeCommand('lprm').stderr).toContain('falta el id');
  });

  it('lpc status muestra la impresora; acción desconocida da error', () => {
    const r = executeCommand('lpc status');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('lp:');
    expect(executeCommand('lpc accionraraa').exitCode).toBe(1);
    expect(executeCommand('lpc accionraraa').stderr).toContain('acción desconocida');
  });

  it('archivo inexistente: exit 1 y no encola', () => {
    const r = executeCommand('lpr nope.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No existe el archivo o el directorio');
    expect(useTerminalStore.getState().printQueue ?? []).toHaveLength(0);
  });

  it('directorio o sin lectura: error y no encola', () => {
    const s = useTerminalStore.getState();
    s.createDir(`${HOME}/carpeta`);
    expect(executeCommand('lpr carpeta').stderr).toContain('Es un directorio');

    s.createFile(`${HOME}/secreto.txt`, 'x');
    s.setNode(`${HOME}/secreto.txt`, { ...s.getNode(`${HOME}/secreto.txt`)!, permissions: { owner: 'usuario', group: 'usuarios', mode: '------' } });
    const r = executeCommand('lpr secreto.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Permission denied');
    expect(useTerminalStore.getState().printQueue ?? []).toHaveLength(0);
  });

  it('pipe con archivo inexistente: NO encola un trabajo fantasma (regresión F7)', () => {
    const r = executeCommand('echo hola | lpr nope.txt');
    expect(r.exitCode).toBe(1);
    expect(useTerminalStore.getState().printQueue ?? []).toHaveLength(0);
  });

  it('pipe sin archivo: encola el stdin', () => {
    const r = executeCommand('echo hola | lpr');
    expect(r.exitCode).toBe(0);
    const q = useTerminalStore.getState().printQueue ?? [];
    expect(q).toHaveLength(1);
    expect(q[0].file).toBe('(stdin)');
  });

  it('sin archivo ni stdin: exit 1', () => {
    const r = executeCommand('lpr');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('falta un archivo');
  });
});
