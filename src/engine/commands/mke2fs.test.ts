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

describe('mke2fs', () => {
  it('formatea un dispositivo de bloque con -t ext4', () => {
    const r = executeCommand('mke2fs -t ext4 /dev/sdb1');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('Creando sistema de archivos ext4 en /dev/sdb1');
  });

  it('formatear NO crea montaje fantasma con target vacío', () => {
    executeCommand('mke2fs -t ext4 /dev/sdb1');
    const mounts = useTerminalStore.getState().mounts;
    expect(mounts.some((m) => m.target === '')).toBe(false);
    expect(executeCommand('mount').stdout).not.toContain('on  type');
  });

  it('registra el formateo en formattedDevices y resetFS lo limpia', () => {
    executeCommand('mke2fs -t ext4 /dev/sdb1');
    expect(useTerminalStore.getState().formattedDevices).toEqual([{ device: '/dev/sdb1', type: 'ext4' }]);
    useTerminalStore.getState().resetFS();
    expect(useTerminalStore.getState().formattedDevices).toEqual([]);
  });

  it('sin dispositivo: exit 1', () => {
    const r = executeCommand('mke2fs');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('falta el dispositivo');
  });

  it('dispositivo inexistente: exit 1', () => {
    const r = executeCommand('mke2fs /dev/nope123');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No existe el archivo o el directorio');
  });

  it('archivo regular no es dispositivo de bloque: exit 1', () => {
    executeCommand('touch sistema.txt');
    const r = executeCommand('mke2fs sistema.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No es un dispositivo de bloque');
  });
});
