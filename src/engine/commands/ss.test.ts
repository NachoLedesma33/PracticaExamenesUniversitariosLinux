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

describe('ss', () => {
  it('encabezado GNU y sockets de escucha', () => {
    const r = executeCommand('ss -tln');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('State');
    expect(r.stdout).toContain('Recv-Q');
    expect(r.stdout).toContain('Local Address:Port');
    expect(r.stdout).toContain('0.0.0.0:22');
    expect(r.stdout).toContain('127.0.0.1:631');
    expect(r.stdout).not.toContain('51234');
  });

  it('sin -n resuelve nombres de servicio (ssh/domain)', () => {
    const r = executeCommand('ss');
    expect(r.stdout).toContain('0.0.0.0:ssh');
    expect(r.stdout).toContain(':domain');
  });

  it('-t solo TCP, -u solo UDP', () => {
    expect(executeCommand('ss -tn').stdout).not.toContain(':53');
    const udp = executeCommand('ss -un');
    expect(udp.stdout).toContain('127.0.0.53:53');
    expect(udp.stdout).not.toContain(':22');
  });

  it('-p como usuario común oculta procesos ajenos (sshd es de root)', () => {
    const r = executeCommand('ss -tlnp');
    expect(r.stdout).toContain('Process');
    expect(r.stdout).not.toContain('users:((');
  });

  it('-p con root (sudo) muestra el dueño del socket', () => {
    const r = executeCommand('sudo ss -tlnp');
    expect(r.stdout).toContain('users:(("sshd",pid=812,fd=3))');
  });

  it('si muere sshd, sus sockets desaparecen (coherencia con kill)', () => {
    expect(executeCommand('kill 812').exitCode).toBe(0);
    const r = executeCommand('ss -tn');
    expect(r.stdout).not.toContain(':22');
  });
});
