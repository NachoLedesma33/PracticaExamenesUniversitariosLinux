import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

function passwdLine(user: string): string {
  const s = useTerminalStore.getState();
  return (s.readFile('/etc/passwd') ?? '').split('\n').find((l) => l.split(':')[0] === user) ?? '';
}

describe('chsh', () => {
  it('-l lista las shells de /etc/shells', () => {
    const r = executeCommand('chsh -l');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('/bin/bash');
    expect(r.stdout).toContain('/bin/sh');
  });

  it('-s cambia la shell del usuario en /etc/passwd', () => {
    const r = executeCommand('chsh -s /bin/sh');
    expect(r.exitCode).toBe(0);
    expect(passwdLine('usuario').endsWith(':/bin/sh')).toBe(true);
  });

  it('shell fuera de /etc/shells: exit 1 y passwd intacto', () => {
    const antes = passwdLine('usuario');
    const r = executeCommand('chsh -s /bin/nope123');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain("no está en /etc/shells");
    expect(passwdLine('usuario')).toBe(antes);
  });

  it('sin -s: exit 1 falta el shell', () => {
    const r = executeCommand('chsh');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('falta el shell');
  });

  it('usuario inexistente: exit 1', () => {
    const r = executeCommand('chsh -s /bin/sh fantasma123');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain("el usuario 'fantasma123' no existe");
  });
});
