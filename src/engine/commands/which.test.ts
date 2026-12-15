import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('which', () => {
  it('encuentra un comando en /bin', () => {
    const r = executeCommand('which ls');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('/bin/ls\n');
    expect(r.stderr).toBe('');
  });

  it('varios comandos: los encontrados a stdout, exit 0', () => {
    const r = executeCommand('which ls cat');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('/bin/ls');
    expect(r.stdout).toContain('/bin/cat');
  });

  it('uno faltante: va a stderr, los demás a stdout, exit 1', () => {
    const r = executeCommand('which ls comandoQueNoExiste123');
    expect(r.exitCode).toBe(1);
    expect(r.stdout).toBe('/bin/ls\n');
    expect(r.stderr).toContain('comandoQueNoExiste123 no encontrado');
  });

  it('todos faltantes: stdout vacío y exit 1', () => {
    const r = executeCommand('which comandoQueNoExiste123');
    expect(r.exitCode).toBe(1);
    expect(r.stdout).toBe('');
    expect(r.stderr).toContain('no encontrado');
  });

  it('sin argumentos: exit 1', () => {
    const r = executeCommand('which');
    expect(r.exitCode).toBe(1);
    expect(r.stdout).toBe('');
  });

  it('con ruta absoluta existente la devuelve tal cual', () => {
    const r = executeCommand('which /bin/ls');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('/bin/ls\n');
  });
});
