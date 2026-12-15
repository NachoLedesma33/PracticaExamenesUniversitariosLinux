import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

const HOME = '/home/usuario';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd(HOME);
  store.createFile(`${HOME}/tres.txt`, 'uno\ndos\ntres\n');
});

describe('tac', () => {
  it('invierte el orden de las líneas desde archivo', () => {
    const r = executeCommand('tac tres.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('tres\ndos\nuno\n');
  });

  it('desde stdin por pipe', () => {
    expect(executeCommand('cat tres.txt | tac').stdout).toBe('tres\ndos\nuno\n');
  });

  it('-s con separador personalizado', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/datos.csv`, 'a,b,c');
    expect(executeCommand('tac -s , datos.csv').stdout).toBe('c,b,a,');
  });

  it('archivo inexistente: exit 1 con mensaje; varios archivos', () => {
    const missing = executeCommand('tac noexiste123.txt');
    expect(missing.exitCode).toBe(1);
    expect(missing.stderr).toContain('noexiste123.txt');
    const both = executeCommand('tac tres.txt tres.txt');
    expect(both.stdout).toBe('tres\ndos\nuno\ntres\ndos\nuno\n');
  });
});

describe('rev', () => {
  it('invierte cada línea', () => {
    expect(executeCommand('rev tres.txt').stdout).toBe('onu\nsod\nsert\n');
  });

  it('desde stdin; conserva líneas vacías', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/para.txt`, 'abc\n\nxy\n');
    expect(executeCommand('cat para.txt | rev').stdout).toBe('cba\n\nyx\n');
  });

  it('archivo inexistente: exit 1', () => {
    const r = executeCommand('rev noexiste123.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('noexiste123.txt');
  });
});

describe('nl', () => {
  it('numera solo líneas no vacías por defecto (ancho 6, tab)', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/conhueco.txt`, 'a\n\nb\n');
    const r = executeCommand('nl conhueco.txt');
    expect(r.exitCode).toBe(0);
    const lines = r.stdout.split('\n');
    expect(lines[0]).toBe('     1\ta');
    expect(lines[2]).toBe('     2\tb');
  });

  it('-b a numera todas; -b n ninguna', () => {
    const all = executeCommand('nl -b a tres.txt');
    expect(all.stdout.split('\n')[1]).toBe('     2\tdos');
    const none = executeCommand('nl -b n tres.txt');
    expect(none.stdout.split('\n')[0]).toBe('      \tuno');
  });

  it('-w ancho, -s separador, -v inicio, -n rz ceros a la izquierda', () => {
    const r = executeCommand('nl -w 2 -s ". " -v 8 tres.txt');
    expect(r.stdout.split('\n')[0]).toBe(' 8. uno');
    expect(r.stdout.split('\n')[2]).toBe('10. tres');
    const rz = executeCommand('nl -n rz -w 3 tres.txt');
    expect(rz.stdout.split('\n')[0]).toBe('001\tuno');
  });

  it('desde stdin; archivo sin permiso: Permission denied', () => {
    expect(executeCommand('cat tres.txt | nl -b a').stdout.split('\n')[0]).toBe('     1\tuno');
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/secreto.txt`, 'x\n');
    const node = store.getNode(`${HOME}/secreto.txt`)!;
    store.setNode(`${HOME}/secreto.txt`, { ...node, permissions: { owner: 'usuario', group: 'usuarios', mode: '------' } });
    const r = executeCommand('nl secreto.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Permission denied');
  });
});
