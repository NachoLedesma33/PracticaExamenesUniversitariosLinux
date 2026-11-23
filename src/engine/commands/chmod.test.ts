import { describe, it, expect, beforeEach } from 'vitest';
import { useTerminalStore } from '../../store/useTerminalStore';
import { executeCommand } from '../executor';

describe('chmod modo simbólico', () => {
  beforeEach(() => {
    const store = useTerminalStore.getState();
    store.resetFS();
    store.setCwd('/home/usuario');
  });

  const modeOf = (path: string) =>
    useTerminalStore.getState().getNode(path)?.permissions.mode;

  it('aplica múltiples cláusulas con = (u=rw,g=rx,o=x)', () => {
    const r = executeCommand('chmod u=rw,g=rx,o=x archi100');
    expect(r.exitCode).toBe(0);
    expect(modeOf('/home/usuario/archi100')).toBe('rw-r-x--x');
  });

  it('aplica modos relativos combinados (ug+rx,o+rw)', () => {
    executeCommand('chmod ug+rx,o+rw texto20');
    expect(modeOf('/home/usuario/texto20')).toBe('rwxr-xrw-');
  });

  it('aplica varias cláusulas relativas (u+rwx,g+r,o-x)', () => {
    executeCommand('chmod u+rwx,g+r,o-x archi10');
    expect(modeOf('/home/usuario/archi10')).toBe('rwxr-----');
  });

  it('= con un solo grupo fija solo ese grupo', () => {
    executeCommand('chmod g=rx archi20');
    expect(modeOf('/home/usuario/archi20')).toBe('rwxr-x---');
  });

  it('octal sigue funcionando', () => {
    executeCommand('chmod 764 archi30');
    expect(modeOf('/home/usuario/archi30')).toBe('rwxrw-r--');
  });
});
