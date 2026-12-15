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

describe('bash/sh/source/.', () => {
  it('bash script.sh pasa los argumentos ($1)', () => {
    useTerminalStore.getState().createFile(`${HOME}/s.sh`, 'echo "hola $1"\n');
    const r = executeCommand('bash s.sh mundo');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('hola mundo');
  });

  it('sh script y sh -c corren igual que bash', () => {
    useTerminalStore.getState().createFile(`${HOME}/s.sh`, 'echo desde-sh\n');
    expect(executeCommand('sh s.sh').stdout).toContain('desde-sh');
    expect(executeCommand("sh -c 'echo directo'").stdout).toContain('directo');
  });

  it('bash -c ejecuta el comando inline', () => {
    const r = executeCommand("bash -c 'echo uno; echo dos'");
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('uno');
    expect(r.stdout).toContain('dos');
  });

  it('bash -c sin comando: exit 2 (no corre vacío en silencio)', () => {
    const r = executeCommand('bash -c');
    expect(r.exitCode).toBe(2);
    expect(r.stderr).toContain('falta el comando');
  });

  it("bash -c '' comando vacío explícito: exit 0", () => {
    const r = executeCommand("bash -c ''");
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('');
  });

  it('bash sin archivo: exit 1 falta el archivo del script', () => {
    const r = executeCommand('bash');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('falta el archivo del script');
  });

  it('bash script inexistente: 127; en pipeline también (handler)', () => {
    const direct = executeCommand('bash nope.sh');
    expect(direct.exitCode).toBe(127);
    expect(direct.stderr).toContain('No existe el archivo o el directorio');
    const piped = executeCommand('bash nope.sh | cat');
    expect(piped.exitCode).toBe(127);
  });

  it('bash sobre un directorio: Es un directorio exit 126', () => {
    const r = executeCommand('bash /tmp');
    expect(r.exitCode).toBe(126);
    expect(r.stderr).toContain('Es un directorio');
  });

  it('source persiste variables en la shell actual', () => {
    useTerminalStore.getState().createFile(`${HOME}/v.sh`, 'MI_VAR=valor123\n');
    expect(executeCommand('source v.sh').exitCode).toBe(0);
    expect(executeCommand('echo $MI_VAR').stdout).toBe('valor123\n');
  });

  it('. (dot) también persiste, como source', () => {
    useTerminalStore.getState().createFile(`${HOME}/v.sh`, 'OTRA_VAR=abc\n');
    expect(executeCommand('. v.sh').exitCode).toBe(0);
    expect(executeCommand('echo $OTRA_VAR').stdout).toBe('abc\n');
  });

  it('bash script NO persiste variables (subshell)', () => {
    useTerminalStore.getState().createFile(`${HOME}/v.sh`, 'SOLO_ADENTRO=xyz\necho adentro=$SOLO_ADENTRO\n');
    const r = executeCommand('bash v.sh');
    expect(r.stdout).toContain('adentro=xyz');
    expect(executeCommand('echo "fuera=[$SOLO_ADENTRO]"').stdout).toBe('fuera=[]\n');
    expect(useTerminalStore.getState().shellVars?.SOLO_ADENTRO).toBeUndefined();
  });

  it('bash -c NO persiste variables (subshell)', () => {
    expect(executeCommand("bash -c 'TMPX=qq; echo $TMPX'").stdout).toBe('qq\n');
    expect(executeCommand('echo "x=[$TMPX]"').stdout).toBe('x=[]\n');
  });

  it('source recibe argumentos ($1)', () => {
    useTerminalStore.getState().createFile(`${HOME}/a.sh`, 'echo arg=$1\n');
    expect(executeCommand('source a.sh primero').stdout).toContain('arg=primero');
  });
});
