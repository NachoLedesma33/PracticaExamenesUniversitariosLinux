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

describe('dmesg', () => {
  it('muestra el buffer del kernel con timestamps del arranque', () => {
    const r = executeCommand('dmesg');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('Linux version');
    expect(r.stdout).toMatch(/\[\s*\d+\.\d{6}\]/);
    expect(r.stdout).toContain('EXT4-fs (sda2)');
    expect(r.stdout).toContain('Server listening on 0.0.0.0 port 22');
  });

  it('la memoria del arranque coincide con free (16328248K)', () => {
    const r = executeCommand('dmesg');
    expect(r.stdout).toContain('16328248K');
  });

  it('con un archivo imprime su contenido (como GNU dmesg FILE)', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/registro.txt`, '[    9.000000] mensaje guardado\n');
    const r = executeCommand('dmesg registro.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('mensaje guardado');
  });

  it('archivo inexistente: exit 1', () => {
    const r = executeCommand('dmesg noexiste123.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('noexiste123.txt');
  });
});
