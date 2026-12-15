import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('quota', () => {
  it('-u usuario existente muestra su cuota con uid de /etc/passwd', () => {
    const r = executeCommand('quota -u usuario');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('Disc quotas for user usuario (uid 1000)');
    expect(r.stdout).toContain('/dev/sda2');
  });

  it('sin -u usa el usuario actual', () => {
    const r = executeCommand('quota');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('user usuario');
  });

  it('usuario inexistente: exit 1 No existe', () => {
    const r = executeCommand('quota -u fantasma123');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('usuario fantasma123: No existe');
    expect(r.stdout).toBe('');
  });
});
