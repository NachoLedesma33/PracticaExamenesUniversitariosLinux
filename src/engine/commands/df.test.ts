import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setCwd('/home/usuario');
  store.setUser('usuario');
});

describe('df', () => {
  it('un path bajo /home muestra el filesystem de /dev/sda2', () => {
    const r = executeCommand('df -h /home/usuario');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('/dev/sda2');
    expect(r.stdout).toContain('/home');
    expect(r.stderr).toBe('');
  });

  it('un path inexistente da error y exit 1, como GNU df', () => {
    const r = executeCommand('df -h /usuario');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('df: /usuario: No existe el fichero o directorio');
    expect(r.stdout).not.toContain('S.archivos');
  });

  it('acepta paths relativos resueltos contra el cwd', () => {
    const r = executeCommand('df -h documentos');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('/dev/sda2');
  });

  it('sin argumentos lista todos los montajes', () => {
    const r = executeCommand('df');

    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('/dev/sda1');
    expect(r.stdout).toContain('/dev/sda2');
    expect(r.stdout).toContain('tmpfs');
  });

  it('mezcla válidos e inválidos: tabla de los válidos, error por stderr, exit 1', () => {
    const r = executeCommand('df -h /usuario /tmp');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('/usuario');
    expect(r.stdout).toContain('tmpfs');
  });
});
