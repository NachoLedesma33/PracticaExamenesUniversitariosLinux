import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('newgrp', () => {
  it('grupo del que el usuario es miembro: fija effectiveGroup', () => {
    const s = useTerminalStore.getState();
    s.updateSession({ effectiveGroup: 'curso' });
    const r = executeCommand('newgrp usuarios');
    expect(r.exitCode).toBe(0);
    expect(useTerminalStore.getState().effectiveGroup).toBe('usuarios');
  });

  it('grupo al que no pertenece: exit 1', () => {
    const r = executeCommand('newgrp root');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain("no pertenece al grupo 'root'");
  });

  it('grupo inexistente: exit 1', () => {
    const r = executeCommand('newgrp nope123');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain("el grupo 'nope123' no existe");
  });

  it('sin grupo: exit 1', () => {
    const r = executeCommand('newgrp');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('falta el grupo');
  });
});
