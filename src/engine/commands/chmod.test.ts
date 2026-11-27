import { describe, it, expect, beforeEach } from 'vitest';
import { useTerminalStore } from '../../store/useTerminalStore';
import { executeCommand } from '../executor';

describe('chmod modo simbólico', () => {
  beforeEach(() => {
    const store = useTerminalStore.getState();
    store.resetFS();
    store.setUser('usuario');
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

  it('aplica -R a directorio y descendientes', () => {
    const store = useTerminalStore.getState();
    store.createDir('/home/usuario/sub');
    store.createFile('/home/usuario/sub/hijo', 'x');

    const r = executeCommand('chmod -R 700 sub');

    expect(r.exitCode).toBe(0);
    expect(modeOf('/home/usuario/sub')).toBe('rwx------');
    expect(modeOf('/home/usuario/sub/hijo')).toBe('rwx------');
  });

  it('rechaza cambio de archivo ajeno salvo root', () => {
    const store = useTerminalStore.getState();
    store.createFile('/home/usuario/ajeno', 'x');
    const initial = modeOf('/home/usuario/ajeno');
    const node = store.getNode('/home/usuario/ajeno')!;
    store.setNode('/home/usuario/ajeno', {
      ...node,
      permissions: { ...node.permissions, owner: 'root' },
    });

    const denied = executeCommand('chmod 777 ajeno');
    expect(denied.exitCode).toBe(1);
    expect(denied.stderr).toContain('Operación no permitida');
    expect(modeOf('/home/usuario/ajeno')).toBe(initial);

    store.setUser('root');
    const allowed = executeCommand('chmod 777 ajeno');
    expect(allowed.exitCode).toBe(0);
    expect(modeOf('/home/usuario/ajeno')).toBe('rwxrwxrwx');
  });

  it('rechaza modos inválidos sin alterar permisos', () => {
    const store = useTerminalStore.getState();
    store.createFile('/home/usuario/inv', 'x');
    const initial = modeOf('/home/usuario/inv');

    const badOctal = executeCommand('chmod 999 inv');
    const badSymbolic = executeCommand('chmod u+ inv');

    expect(badOctal.exitCode).toBe(1);
    expect(badOctal.stderr).toContain('modo inválido');
    expect(badSymbolic.exitCode).toBe(1);
    expect(badSymbolic.stderr).toContain('modo inválido');
    expect(modeOf('/home/usuario/inv')).toBe(initial);
  });
});
