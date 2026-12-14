import { describe, it, expect, beforeEach } from 'vitest';
import { printf } from './printf';
import { executeCommand } from '../executor';
import { runScriptText } from '../script/interpreter';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

const run = (args: string[]) => printf.execute(args, []);

describe('printf', () => {
  it('aplica formato y escapes', () => {
    expect(run(['Hola %s\n', 'mundo']).stdout).toBe('Hola mundo\n');
    expect(run(['a\tb']).stdout).toBe('a\tb');
  });

  it('ancho con ceros y alineacion', () => {
    expect(run(['%05d', '42']).stdout).toBe('00042');
    expect(run(['%-6s|', 'hi']).stdout).toBe('hi    |');
    expect(run(['%5d|', '7']).stdout).toBe('    7|');
  });

  it('reutiliza el formato hasta agotar argumentos', () => {
    expect(run(['%s=%d\n', 'a', '1', 'b', '2']).stdout).toBe('a=1\nb=2\n');
  });

  it('%% literal y argumentos faltantes', () => {
    expect(run(['100%%']).stdout).toBe('100%');
    expect(run(['[%s][%d]']).stdout).toBe('[][0]');
  });

  it('funciona desde la terminal con formato entrecomillado con espacios', () => {
    const r = executeCommand('printf "Hola %s\\n" mundo');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('Hola mundo\n');
  });

  it('funciona dentro de scripts', () => {
    const r = runScriptText('nombre="Ana"\nprintf "[%s]\\n" "$nombre"\n', { scriptName: 't.sh', args: [] });
    expect(r.stdout).toBe('[Ana]\n');
  });

  it('sin formato devuelve error', () => {
    const r = run([]);
    expect(r.exitCode).toBe(1);
  });
});
