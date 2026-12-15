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

describe('dd', () => {
  it('copia if->of respetando bs/count y reporta bytes honestos', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/entrada.txt`, '1234567890');
    const r = executeCommand('dd if=entrada.txt of=salida.txt bs=4 count=2');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('2+0 registros leídos');
    expect(r.stdout).toContain('8 bytes copiados');
    expect(s.readFile(`${HOME}/salida.txt`)).toBe('12345678');
  });

  it('cuenta registro parcial cuando el tamaño no es múltiplo de bs', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/entrada.txt`, '1234567');
    const r = executeCommand('dd if=entrada.txt of=salida.txt bs=4');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('1+1 registros leídos');
    expect(r.stdout).toContain('7 bytes copiados');
    expect(s.readFile(`${HOME}/salida.txt`)).toBe('1234567');
  });

  it('/dev/zero con bs/count escribe ceros reales de ese tamaño', () => {
    const s = useTerminalStore.getState();
    const r = executeCommand('dd if=/dev/zero of=ceros.bin bs=1024 count=3');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('3+0 registros escritos');
    expect(r.stdout).toContain('3072 bytes copiados');
    expect(s.readFile(`${HOME}/ceros.bin`)).toBe('\0'.repeat(3072));
  });

  it('if inexistente: exit 1 y NO crea el destino', () => {
    const s = useTerminalStore.getState();
    const r = executeCommand('dd if=nope.txt of=salida.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No existe el archivo o el directorio');
    expect(s.nodeExists(`${HOME}/salida.txt`)).toBe(false);
  });

  it('of en directorio de solo lectura: Permission denied', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/entrada.txt`, 'datos');
    s.createDir(`${HOME}/rodir`);
    s.setNode(`${HOME}/rodir`, { ...s.getNode(`${HOME}/rodir`)!, permissions: { owner: 'root', group: 'root', mode: 'rwxr-xr-x' } });
    const r = executeCommand('dd if=entrada.txt of=rodir/salida.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Permission denied');
  });

  it('of sobre archivo 444 ajeno: Permission denied', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/entrada.txt`, 'datos');
    s.createFile(`${HOME}/protegido.txt`, 'viejo');
    s.setNode(`${HOME}/protegido.txt`, { ...s.getNode(`${HOME}/protegido.txt`)!, permissions: { owner: 'root', group: 'root', mode: 'r--r--r--' } });
    const r = executeCommand('dd if=entrada.txt of=protegido.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Permission denied');
    expect(s.readFile(`${HOME}/protegido.txt`)).toBe('viejo');
  });

  it('if es un directorio: Es un directorio', () => {
    const r = executeCommand('dd if=/tmp of=salida.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Es un directorio');
  });

  it('bs inválido: exit 1 tamaño de bloque inválido', () => {
    const r = executeCommand('dd if=/dev/zero of=salida.txt bs=abc');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('tamaño de bloque inválido');
  });

  it('count inválido: exit 1 número inválido', () => {
    const r = executeCommand('dd if=/dev/zero of=salida.txt count=xyz');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('número inválido');
  });

  it('skip saltea bloques de entrada', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/entrada.txt`, '123456');
    const r = executeCommand('dd if=entrada.txt of=salida.txt bs=2 skip=1 count=1');
    expect(r.exitCode).toBe(0);
    expect(s.readFile(`${HOME}/salida.txt`)).toBe('34');
  });

  it('seek escribe desplazado conservando el prefijo existente', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/entrada.txt`, 'xy');
    s.createFile(`${HOME}/salida.txt`, 'AAAA');
    const r = executeCommand('dd if=entrada.txt of=salida.txt bs=2 seek=1');
    expect(r.exitCode).toBe(0);
    expect(s.readFile(`${HOME}/salida.txt`)).toBe('AAxy');
  });

  it('of=/dev/null descarta y solo reporta estadísticas', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/entrada.txt`, '12345');
    const r = executeCommand('dd if=entrada.txt of=/dev/null bs=5');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('5 bytes copiados');
  });

  it('if=/dev/null produce archivo vacío', () => {
    const s = useTerminalStore.getState();
    const r = executeCommand('dd if=/dev/null of=vacio.txt bs=512');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('0 bytes copiados');
    expect(s.readFile(`${HOME}/vacio.txt`)).toBe('');
  });

  it('sin of escribe los datos a stdout junto a las estadísticas', () => {
    const s = useTerminalStore.getState();
    s.createFile(`${HOME}/entrada.txt`, 'hola');
    const r = executeCommand('dd if=entrada.txt bs=4');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('hola');
    expect(r.stdout).toContain('4 bytes copiados');
  });

  it('desde stdin por pipe (sin if)', () => {
    const r = executeCommand('echo hola | dd bs=10');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('hola');
  });
});
