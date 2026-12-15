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

  it('alinea columnas: Uso% y Montado en arrancan en la misma posición en todas las filas', () => {
    for (const cmd of ['df', 'df -h', 'df -i']) {
      const r = executeCommand(cmd);
      const [header, ...data] = r.stdout.trim().split('\n');
      const pctLabel = cmd === 'df -i' ? 'IUs%' : 'Uso%';
      const pctEnd = header.indexOf(pctLabel) + pctLabel.length;
      const mountStart = header.indexOf('Montado en');
      expect(data.length).toBeGreaterThan(1);
      for (const line of data) {
        const m = line.match(/(\d+)%/);
        expect(m).not.toBeNull();
        expect((m!.index ?? 0) + m![1]!.length + 1).toBe(pctEnd);
        expect(line.indexOf('/', m!.index ?? 0)).toBe(mountStart);
      }
    }
  });

  it('mezcla válidos e inválidos: tabla de los válidos, error por stderr, exit 1', () => {
    const r = executeCommand('df -h /usuario /tmp');

    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('/usuario');
    expect(r.stdout).toContain('tmpfs');
  });
});
