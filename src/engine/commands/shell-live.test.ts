import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';
import { decodePrompt } from '../../components/terminal-prompt';

const HOME = '/home/usuario';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd(HOME);
});

describe('shell viva (Fase 4)', () => {
  it('export PS1 cambia el prompt decodificado', () => {
    executeCommand("export PS1='\\u>> '");
    const store = useTerminalStore.getState();
    const ps1 = store.shellVars?.PS1 ?? '';
    const prompt = decodePrompt(ps1, { user: 'usuario', hostname: 'sopractica', cwd: HOME, home: HOME, vars: store.shellVars });
    expect(prompt).toBe('usuario>> ');
  });

  it('$RANDOM: entero 0..32767 en cada expansión', () => {
    const a = executeCommand('echo $RANDOM').stdout.trim();
    expect(a).toMatch(/^\d+$/);
    expect(Number(a)).toBeLessThanOrEqual(32767);
    const b = executeCommand('echo ${RANDOM}').stdout.trim();
    expect(b).toMatch(/^\d+$/);
    const c = executeCommand('echo $((RANDOM % 100))').stdout.trim();
    expect(Number(c)).toBeLessThan(100);
  });

  it('$LINENO en un script es la línea real del fuente', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/con-lineas.sh`, '#!/bin/bash\n# un comentario\n\necho "linea $LINENO"\necho "otra $LINENO"\n');
    const r = executeCommand('bash con-lineas.sh');
    expect(r.stdout).toContain('linea 4');
    expect(r.stdout).toContain('otra 5');
  });

  it('set -x en un script traza solo entre el -x y el +x', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/traza.sh`, 'echo antes\nset -x\necho hola\nset +x\necho despues\n');
    const r = executeCommand('bash traza.sh');
    expect(r.stdout).toContain('antes');
    expect(r.stderr).toContain('+ echo hola');
    expect(r.stderr).toContain('+ set +x');
    expect(r.stderr).not.toContain('echo antes');
    expect(r.stderr).not.toContain('echo despues');
  });

  it('set -x respeta $PS4', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/ps4.sh`, "PS4='>> '\nset -x\necho hi\n");
    const r = executeCommand('bash ps4.sh');
    expect(r.stderr).toContain('>> echo hi');
  });

  it('set -x interactivo traza los comandos siguientes de la terminal', () => {
    executeCommand('set -x');
    expect(useTerminalStore.getState().xtrace).toBe(true);
    const r = executeCommand('echo hola');
    expect(r.stdout).toContain('hola');
    expect(r.stderr).toContain('+ echo hola');
    executeCommand('set +x');
    expect(useTerminalStore.getState().xtrace).toBe(false);
    const off = executeCommand('echo chau');
    expect(off.stderr).not.toContain('+ echo chau');
  });

  it('source con set -x deja la traza activa en la shell actual', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/activa-traza.sh`, 'set -x\n');
    executeCommand('source activa-traza.sh');
    expect(useTerminalStore.getState().xtrace).toBe(true);
    executeCommand('set +x');
  });
});
