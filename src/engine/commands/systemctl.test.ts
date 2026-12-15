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

describe('systemctl', () => {
  it('status de una unidad activa: Loaded, Active running y Main PID', () => {
    const r = executeCommand('systemctl status sshd');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('sshd.service - OpenBSD Secure Shell server');
    expect(r.stdout).toContain('Loaded: loaded (/lib/systemd/system/sshd.service; enabled;');
    expect(r.stdout).toContain('Active: active (running)');
    expect(r.stdout).toContain('Main PID: 812 (sshd)');
  });

  it('is-active: exit 0 si activa, 3 si inactiva', () => {
    expect(executeCommand('systemctl is-active sshd').stdout.trim()).toBe('active');
    expect(executeCommand('systemctl is-active sshd').exitCode).toBe(0);
    const off = executeCommand('systemctl is-active bluetooth');
    expect(off.stdout.trim()).toBe('inactive');
    expect(off.exitCode).toBe(3);
  });

  it('sin root no puede parar un servicio (y queda activa)', () => {
    const r = executeCommand('systemctl stop sshd');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Access denied');
    expect(executeCommand('systemctl is-active sshd').stdout.trim()).toBe('active');
  });

  it('sudo stop: sale de ps y de ss (coherencia con el puerto 22)', () => {
    expect(executeCommand('sudo systemctl stop sshd').exitCode).toBe(0);
    expect(executeCommand('systemctl is-active sshd').stdout.trim()).toBe('inactive');
    expect(executeCommand('systemctl status sshd').exitCode).toBe(3);
    expect(executeCommand('systemctl status sshd').stdout).toContain('inactive (dead)');
    expect(executeCommand('ps aux').stdout).not.toContain('sshd');
    expect(executeCommand('ss -tln').stdout).not.toContain(':22');
  });

  it('sudo start: vuelve el proceso con su PID original', () => {
    executeCommand('sudo systemctl stop cron');
    expect(executeCommand('ps aux').stdout).not.toContain('cron');
    expect(executeCommand('sudo systemctl start cron').exitCode).toBe(0);
    expect(executeCommand('systemctl is-active cron').stdout.trim()).toBe('active');
    expect(executeCommand('ps aux').stdout).toMatch(/\bcron\b/);
    expect(executeCommand('pstree 1').stdout).toContain('cron(900)');
  });

  it('restart de una activa deja el mismo PID y registra en el journal', () => {
    const r = executeCommand('sudo systemctl restart sshd');
    expect(r.exitCode).toBe(0);
    expect(executeCommand('systemctl status sshd').stdout).toContain('Main PID: 812');
    expect(executeCommand('journalctl -u sshd').stdout).toContain('Restarted sshd.service');
  });

  it('enable/disable persisten en sesión; is-enabled refleja el cambio', () => {
    expect(executeCommand('systemctl is-enabled bluetooth').stdout.trim()).toBe('disabled');
    const en = executeCommand('sudo systemctl enable bluetooth');
    expect(en.stdout).toContain('Created symlink');
    expect(executeCommand('systemctl is-enabled bluetooth').stdout.trim()).toBe('enabled');
    executeCommand('sudo systemctl disable sshd');
    expect(executeCommand('systemctl is-enabled sshd').stdout.trim()).toBe('disabled');
    // deshabilitar no para el servicio en curso
    expect(executeCommand('systemctl is-active sshd').stdout.trim()).toBe('active');
  });

  it('enable sin root: Access denied', () => {
    expect(executeCommand('systemctl enable bluetooth').exitCode).toBe(1);
    expect(executeCommand('systemctl is-enabled bluetooth').stdout.trim()).toBe('disabled');
  });

  it('list-units muestra activas e inactivas', () => {
    const r = executeCommand('systemctl list-units');
    expect(r.stdout).toContain('UNIT');
    expect(r.stdout).toContain('sshd.service');
    expect(r.stdout).toContain('bluetooth.service');
    expect(r.stdout).toContain('multi-user.target');
    expect(r.stdout).toContain('inactive');
  });

  it('unidad desconocida: exit 4, "could not be found"', () => {
    const r = executeCommand('systemctl status noexiste');
    expect(r.exitCode).toBe(4);
    expect(r.stderr).toContain('Unit noexiste.service could not be found.');
  });

  it('verbo desconocido y unidad faltante: error claro', () => {
    expect(executeCommand('systemctl frobnicate sshd').exitCode).toBe(1);
    expect(executeCommand('systemctl frobnicate sshd').stderr).toContain('orden desconocida');
    expect(executeCommand('systemctl start').exitCode).toBe(1);
  });

  it('systemd.service no se puede parar ni con sudo', () => {
    const r = executeCommand('sudo systemctl stop systemd');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('cannot be stopped');
    expect(executeCommand('systemctl is-active systemd').stdout.trim()).toBe('active');
  });
});
