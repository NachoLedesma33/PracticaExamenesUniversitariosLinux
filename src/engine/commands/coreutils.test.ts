import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('true / false', () => {
  it('true sale 0 sin salida; false sale 1 sin salida', () => {
    const t = executeCommand('true');
    expect(t.exitCode).toBe(0);
    expect(t.stdout).toBe('');
    const f = executeCommand('false');
    expect(f.exitCode).toBe(1);
    expect(f.stdout).toBe('');
  });

  it('encadenan con && y ||', () => {
    expect(executeCommand('true && echo ok').stdout.trim()).toBe('ok');
    expect(executeCommand('false || echo fallo').stdout.trim()).toBe('fallo');
    expect(executeCommand('true || echo no').stdout.trim()).toBe('');
  });
});

describe('yes', () => {
  it('sin texto repite "y" (acotado); con texto lo repite', () => {
    const a = executeCommand('yes');
    expect(a.exitCode).toBe(0);
    expect(a.stdout.trim().split('\n').every((l) => l === 'y')).toBe(true);
    const b = executeCommand('yes hola');
    expect(b.stdout).toContain('hola\nhola');
    expect(b.stdout.trim().split('\n').length).toBeLessThanOrEqual(20);
  });
});

describe('basename', () => {
  it('última componente, con y sin sufijo, casos borde', () => {
    expect(executeCommand('basename /home/usuario/notas.txt').stdout.trim()).toBe('notas.txt');
    expect(executeCommand('basename notas.txt .txt').stdout.trim()).toBe('notas');
    expect(executeCommand('basename /').stdout.trim()).toBe('/');
    expect(executeCommand('basename foo/').stdout.trim()).toBe('foo');
    expect(executeCommand('basename ""').stdout.trim()).toBe('.');
  });

  it('-a procesa varios; sin operando falla', () => {
    const r = executeCommand('basename -a /a/b.txt /c/d.txt');
    expect(r.stdout.trim().split('\n')).toEqual(['b.txt', 'd.txt']);
    const none = executeCommand('basename');
    expect(none.exitCode).toBe(1);
  });

  it('no exige que el archivo exista (es textual)', () => {
    expect(executeCommand('basename /no/existe123.txt').exitCode).toBe(0);
  });
});

describe('dirname', () => {
  it('directorio contenedor y casos borde', () => {
    expect(executeCommand('dirname /home/usuario/notas.txt').stdout.trim()).toBe('/home/usuario');
    expect(executeCommand('dirname notas.txt').stdout.trim()).toBe('.');
    expect(executeCommand('dirname /notas.txt').stdout.trim()).toBe('/');
    expect(executeCommand('dirname /').stdout.trim()).toBe('/');
    expect(executeCommand('dirname ""').stdout.trim()).toBe('.');
    expect(executeCommand('dirname a/b c').stdout.trim().split('\n')).toEqual(['a', '.']);
  });

  it('sin operando falla', () => {
    expect(executeCommand('dirname').exitCode).toBe(1);
  });
});

describe('seq', () => {
  it('1..N, rango simple, con incremento y descendente', () => {
    expect(executeCommand('seq 3').stdout.trim()).toBe('1\n2\n3');
    expect(executeCommand('seq 2 4').stdout.trim()).toBe('2\n3\n4');
    expect(executeCommand('seq 2 2 8').stdout.trim()).toBe('2\n4\n6\n8');
    expect(executeCommand('seq 5 -1 1').stdout.trim()).toBe('5\n4\n3\n2\n1');
    expect(executeCommand('seq 5 1').stdout.trim()).toBe('5\n4\n3\n2\n1');
  });

  it('decimales preservan la precisión de entrada', () => {
    expect(executeCommand('seq 0.5 1.5').stdout.trim()).toBe('0.5\n1.5');
    expect(executeCommand('seq 0 0.5 1').stdout.trim()).toBe('0.0\n0.5\n1.0');
  });

  it('-w rellena con ceros; -s cambia el separador; -f formatea', () => {
    expect(executeCommand('seq -w 8 10').stdout.trim()).toBe('08\n09\n10');
    expect(executeCommand('seq -s , 1 3').stdout.trim()).toBe('1,2,3');
    expect(executeCommand("seq -f '%03g' 2").stdout.trim()).toBe('001\n002');
    expect(executeCommand('seq -f %02d 2').stdout.trim()).toBe('01\n02');
  });

  it('incremento cero e inválidos salen 1', () => {
    expect(executeCommand('seq 1 0 3').exitCode).toBe(1);
    expect(executeCommand('seq abc').exitCode).toBe(1);
    expect(executeCommand('seq').exitCode).toBe(1);
  });

  it('funciona en pipe', () => {
    expect(executeCommand('seq 3 | wc -l').stdout.trim()).toBe('3');
  });
});

describe('printenv', () => {
  it('sin args vuelca el entorno (HOME presente)', () => {
    const r = executeCommand('printenv');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('HOME=/home/usuario');
  });

  it('con variable imprime el valor; inexistente sale 1 sin salida', () => {
    expect(executeCommand('printenv HOME').stdout.trim()).toBe('/home/usuario');
    expect(executeCommand('printenv USER').stdout.trim()).toBe('usuario');
    const missing = executeCommand('printenv VARIABLE_QUE_NO_EXISTE_123');
    expect(missing.exitCode).toBe(1);
    expect(missing.stdout).toBe('');
  });

  it('variables de sesión exportadas aparecen', () => {
    executeCommand('export MI_VAR=hola123');
    expect(executeCommand('printenv MI_VAR').stdout.trim()).toBe('hola123');
  });
});
