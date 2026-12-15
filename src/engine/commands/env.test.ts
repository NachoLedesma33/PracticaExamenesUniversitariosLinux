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

describe('env', () => {
  it('lista el entorno: cada variable en su propia línea (sin \\n literal)', () => {
    const r = executeCommand('env');
    expect(r.exitCode).toBe(0);
    for (const line of r.stdout.trim().split('\n')) {
      expect(line).toMatch(/^[A-Za-z_][A-Za-z0-9_]*=/);
    }
    expect(r.stdout).toContain('HOME=/home/usuario');
    expect(r.stdout).toContain('USER=usuario');
    expect(r.stdout).toContain('PWD=/home/usuario');
    expect(r.stdout).not.toContain('\\nUSER');
  });

  it('refleja el directorio actual en PWD y el usuario', () => {
    const s = useTerminalStore.getState();
    s.createDir(`${HOME}/sub`);
    s.setCwd(`${HOME}/sub`);
    const r = executeCommand('env');
    expect(r.stdout).toContain(`PWD=${HOME}/sub`);
  });

  it('incluye las variables asignadas y exportadas de la sesión', () => {
    executeCommand('MI_VAR="Hola mundo"');
    executeCommand('export MI_VAR');
    expect(executeCommand('env').stdout).toContain('MI_VAR=Hola mundo');
  });

  it('env VAR=valor sin programa lo imprime pero no lo persiste', () => {
    const r = executeCommand('env FOO=bar');
    expect(r.stdout).toContain('FOO=bar');
    expect(executeCommand('env').stdout).not.toContain('FOO=bar');
  });

  it('env VAR=valor programa ejecuta el programa con el valor aplicado', () => {
    const r = executeCommand('env FOO=bar env');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('FOO=bar');
    // y no queda aplicado después
    expect(executeCommand('env').stdout).not.toContain('FOO=bar');
  });

  it('env -i arranca vacío; con asignaciones solo muestra esas', () => {
    expect(executeCommand('env -i').stdout.trim()).toBe('');
    expect(executeCommand('env -i').stdout).not.toContain('HOME=');
    const r = executeCommand('env -i FOO=bar');
    expect(r.stdout).toBe('FOO=bar\n');
  });

  it('env con programa inexistente: exit 127 honesto', () => {
    const r = executeCommand('env FOO=bar comandoQueNoExiste123');
    expect(r.exitCode).toBe(127);
    expect(r.stderr).toContain('comandoQueNoExiste123');
  });
});
