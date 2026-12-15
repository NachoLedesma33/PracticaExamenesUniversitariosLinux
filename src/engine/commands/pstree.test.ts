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

describe('pstree', () => {
  it('árbol completo desde init con la jerarquía real (ppid)', () => {
    const r = executeCommand('pstree');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('init(1)');
    expect(r.stdout).toContain('├── sshd(812)');
    expect(r.stdout).toContain('bash(1234)');
    expect(r.stdout).toContain('├── ps(2345)');
    expect(r.stdout).toContain('└── vim(2401)');
    expect(r.stdout).toContain('find / -name *.txt(456)');
  });

  it('con PID: solo el subárbol de ese proceso', () => {
    const r = executeCommand('pstree 1234');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('bash(1234)');
    expect(r.stdout).toContain('ps(2345)');
    expect(r.stdout).not.toContain('init(1)');
    expect(r.stdout).not.toContain('sshd(812)');
  });

  it('PID inexistente: exit 1', () => {
    const r = executeCommand('pstree 99999');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('proceso no encontrado');
  });

  it('tras matar un proceso desaparece del árbol', () => {
    expect(executeCommand('kill 2401').exitCode).toBe(0);
    const r = executeCommand('pstree 1234');
    expect(r.stdout).not.toContain('vim(2401)');
    expect(r.stdout).toContain('ps(2345)');
  });
});
