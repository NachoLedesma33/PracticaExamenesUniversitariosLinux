import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';
import { FLAG_SPECS } from '../flag-policy';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('F4 política de flags desconocidas', () => {
  it('ls -Z: error honesto, sin stdout', () => {
    const r = executeCommand('ls -Z');
    expect(r.exitCode).toBe(1);
    expect(r.stdout).toBe('');
    expect(r.stderr).toContain("ls: opción desconocida '-Z'");
  });

  it('ls -la y --all siguen funcionando', () => {
    expect(executeCommand('ls -la').exitCode).toBe(0);
    expect(executeCommand('ls --all').exitCode).toBe(0);
    expect(executeCommand('ls --color=auto').exitCode).toBe(0);
  });

  it('flag larga desconocida también se rechaza (con =valor incluido)', () => {
    const r = executeCommand('ls --bogus=1');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain("opción desconocida '--bogus=1'");
  });

  it('grep: desconocida sale con exit 2 (familia grep)', () => {
    const r = executeCommand('grep -Z patron /etc/passwd');
    expect(r.exitCode).toBe(2);
    expect(r.stderr).toContain("grep: opción desconocida '-Z'");
    expect(executeCommand('grep -i usuario /etc/passwd').exitCode).toBe(0);
  });

  it('head/tail: formas pegadas válidas (-n2, -5, --lines=2) no se rechazan', () => {
    expect(executeCommand('head -n2 /etc/passwd').exitCode).toBe(0);
    expect(executeCommand('head -5 /etc/passwd').exitCode).toBe(0);
    expect(executeCommand('head --lines=2 /etc/passwd').stderr).not.toContain('opción desconocida');
    expect(executeCommand('tail -n +2 /etc/passwd').exitCode).toBe(0);
    const bad = executeCommand('head -x /etc/passwd');
    expect(bad.exitCode).toBe(1);
    expect(bad.stderr).toContain("head: opción desconocida '-x'");
  });

  it('kill: señal numérica pasa; letra desconocida la corta la política central', () => {
    expect(executeCommand('kill -9 2401').exitCode).toBe(0);
    const r = executeCommand('kill -Z 2401');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain("kill: opción desconocida '-Z'");
  });

  it('date: -d y --date= válidos; -Z rechazado', () => {
    expect(executeCommand('date -d tomorrow').exitCode).toBe(0);
    expect(executeCommand('date --date=@0').exitCode).toBe(0);
    expect(executeCommand('date -Z').stderr).toContain("date: opción desconocida '-Z'");
  });

  it('sort: -k2 pegado y -t : válidos; -Z rechazado', () => {
    expect(executeCommand('sort -k2 /etc/passwd').exitCode).toBe(0);
    expect(executeCommand('sort -t : /etc/passwd').exitCode).toBe(0);
    expect(executeCommand('sort -Z /etc/passwd').stderr).toContain("sort: opción desconocida '-Z'");
  });

  it('procesos/sistema: ps aux, df -h, mount -t siguen; desconocidas cortan', () => {
    expect(executeCommand('ps aux').exitCode).toBe(0);
    expect(executeCommand('ps -Z').stderr).toContain("ps: opción desconocida '-Z'");
    expect(executeCommand('df -h').exitCode).toBe(0);
    expect(executeCommand('df -Z').stderr).toContain("df: opción desconocida '-Z'");
  });

  it('en pipeline, el error de flag se propaga (no ejecuta el resto)', () => {
    const r = executeCommand('ls -Z | wc -l');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('opción desconocida');
  });

  it('barrido: todo comando con política rechaza -Z y una larga inventada', () => {
    const names = Object.keys(FLAG_SPECS);
    expect(names.length).toBeGreaterThan(80);
    for (const name of names) {
      const short = executeCommand(`${name} -Z`);
      expect(short.exitCode, `${name} -Z`).not.toBe(0);
      expect(short.stderr, `${name} -Z`).toContain('opción desconocida');
      expect(short.stderr, `${name} -Z`).toContain(name);
      const long = executeCommand(`${name} --opcion-inexistente-f4`);
      expect(long.exitCode, `${name} --opcion-inexistente-f4`).not.toBe(0);
      expect(long.stderr, `${name} --opcion-inexistente-f4`).toContain('opción desconocida');
    }
  });
});
