import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('pgrep', () => {
  it('encuentra PID por nombre de programa', () => {
    expect(executeCommand('pgrep sshd').stdout.trim()).toBe('812');
    expect(executeCommand('pgrep bash').stdout.trim()).toBe('1234\n3100');
  });

  it('sin coincidencias sale 1 sin salida', () => {
    const r = executeCommand('pgrep proceso-que-no-existe-xyz');
    expect(r.exitCode).toBe(1);
    expect(r.stdout).toBe('');
  });

  it('-f busca en la línea completa; sin -f solo en el nombre', () => {
    expect(executeCommand('pgrep -f find').stdout.trim()).toBe('456');
    expect(executeCommand('pgrep find').stdout.trim()).toBe('456');
    expect(executeCommand('pgrep -f txt').stdout.trim()).toBe('456');
    expect(executeCommand('pgrep txt').exitCode).toBe(1);
  });

  it('-x exacto, -i ignora caso, -l lista nombre, -a línea completa', () => {
    expect(executeCommand('pgrep -x bash').stdout.trim()).toBe('1234\n3100');
    expect(executeCommand('pgrep -x bas').exitCode).toBe(1);
    expect(executeCommand('pgrep -i SSHD').stdout.trim()).toBe('812');
    expect(executeCommand('pgrep -l sshd').stdout.trim()).toBe('812 sshd');
    expect(executeCommand('pgrep -a -f find').stdout.trim()).toBe('456 find / -name *.txt');
  });

  it('-n el más nuevo, -o el más viejo, -c cuenta, -u filtra usuario', () => {
    expect(executeCommand('pgrep -n bash').stdout.trim()).toBe('3100');
    expect(executeCommand('pgrep -o bash').stdout.trim()).toBe('1234');
    expect(executeCommand('pgrep -c bash').stdout.trim()).toBe('2');
    expect(executeCommand('pgrep -u root sshd').stdout.trim()).toBe('812');
    expect(executeCommand('pgrep -u alumno20 bash').stdout.trim()).toBe('3100');
  });

  it('regex inválida sale 2 con mensaje', () => {
    const r = executeCommand("pgrep '['");
    expect(r.exitCode).toBe(2);
    expect(r.stderr).toContain('regex inválida');
  });
});

describe('pkill', () => {
  it('termina el proceso (desaparece de ps/pgrep)', () => {
    const r = executeCommand('pkill sshd');
    expect(r.exitCode).toBe(0);
    expect(executeCommand('pgrep sshd').exitCode).toBe(1);
    expect(executeCommand('ps aux').stdout).not.toContain('sshd');
  });

  it('-9 fuerza; sin coincidencias sale 1', () => {
    expect(executeCommand('pkill -9 vim').exitCode).toBe(0);
    expect(executeCommand('pgrep vim').exitCode).toBe(1);
    expect(executeCommand('pkill proceso-que-no-existe-xyz').exitCode).toBe(1);
  });

  it('no mata al PID 1 ni siquiera con -9', () => {
    const r = executeCommand('pkill -9 init');
    expect(r.exitCode).toBe(1);
    expect(executeCommand('pgrep init').stdout.trim()).toBe('1');
  });

  it('-f con patrón de línea completa y -n solo el más nuevo', () => {
    expect(executeCommand('pkill -f "find /"').exitCode).toBe(0);
    expect(executeCommand('pgrep -f find').exitCode).toBe(1);
    expect(executeCommand('pkill -n bash').exitCode).toBe(0);
    expect(executeCommand('pgrep bash').stdout.trim()).toBe('1234');
  });

  it('señal desconocida sale 1', () => {
    const r = executeCommand('pkill -99 vim');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('señal desconocida');
  });
});
