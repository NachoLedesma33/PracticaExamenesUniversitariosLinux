import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('umask', () => {
  it('sin argumentos imprime la máscara actual (0022 por defecto)', () => {
    const r = executeCommand('umask');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('0022\n');
  });

  it('fija un valor octal y lo refleja', () => {
    expect(executeCommand('umask 027').exitCode).toBe(0);
    expect(executeCommand('umask').stdout).toBe('0027\n');
  });

  it('acepta octal sin cero inicial (22 == 0022)', () => {
    expect(executeCommand('umask 77').exitCode).toBe(0);
    expect(executeCommand('umask').stdout).toBe('0077\n');
    expect(executeCommand('umask 22').exitCode).toBe(0);
    expect(executeCommand('umask').stdout).toBe('0022\n');
  });

  it('valor inválido: exit 1 y la máscara no cambia', () => {
    expect(executeCommand('umask 999').exitCode).toBe(1);
    expect(executeCommand('umask 999').stderr).toContain("valor inválido '999'");
    expect(executeCommand('umask 8').exitCode).toBe(1);
    expect(executeCommand('umask').stdout).toBe('0022\n');
  });

  it('-S muestra la máscara en forma simbólica', () => {
    expect(executeCommand('umask -S').stdout).toBe('u=rwx,g=rx,o=rx\n');
    executeCommand('umask 077');
    expect(executeCommand('umask -S').stdout).toBe('u=rwx,g=,o=\n');
  });

  it('acepta especificación simbólica al fijar', () => {
    executeCommand('umask 0777');
    expect(executeCommand('umask u=rwx,g=rx,o=rx').exitCode).toBe(0);
    expect(executeCommand('umask').stdout).toBe('0022\n');
  });

  it('-S con valor fija y muestra el resultado simbólico', () => {
    const r = executeCommand('umask -S 000');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('u=rwx,g=rwx,o=rwx\n');
    expect(executeCommand('umask').stdout).toBe('0000\n');
  });
});
