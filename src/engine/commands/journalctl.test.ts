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

describe('journalctl', () => {
  it('sin opciones: entradas de arranque con host y origen', () => {
    const r = executeCommand('journalctl');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('systemd[1]: systemd 255 running');
    expect(r.stdout).toContain('sshd[812]: Server listening on 0.0.0.0 port 22.');
    expect(r.stdout).toContain('cron[900]:');
  });

  it('-n N muestra solo las últimas N entradas', () => {
    const r = executeCommand('journalctl -n 2');
    const lines = r.stdout.trim().split('\n');
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain('publickey');
  });

  it('--lines=N también acota', () => {
    const r = executeCommand('journalctl --lines=1');
    expect(r.stdout.trim().split('\n')).toHaveLength(1);
  });

  it('-u filtra por servicio', () => {
    const r = executeCommand('journalctl -u sshd');
    expect(r.stdout).toContain('sshd[812]');
    expect(r.stdout).not.toContain('cron[900]');
  });

  it('-u con unidad sin entradas: -- No entries --', () => {
    const r = executeCommand('journalctl -u bluetooth');
    expect(r.stdout.trim()).toBe('-- No entries --');
    expect(r.exitCode).toBe(0);
  });

  it('las acciones de systemctl quedan en el journal', () => {
    executeCommand('sudo systemctl stop cron');
    const r = executeCommand('journalctl -u cron');
    expect(r.stdout).toContain('Stopped cron.service.');
  });

  it('un start denegado aparece con -p err', () => {
    executeCommand('systemctl start sshd'); // sin root: Access denied
    const r = executeCommand('journalctl -p err');
    expect(r.stdout).toContain('Failed to start sshd.service: Access denied');
  });

  it('los mensajes de wall aparecen en el journal', () => {
    executeCommand('wall examen manana 9hs');
    const r = executeCommand('journalctl');
    expect(r.stdout).toContain('Broadcast message from usuario');
    expect(r.stdout).toContain('examen manana 9hs');
  });
});
