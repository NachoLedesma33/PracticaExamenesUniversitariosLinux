import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

const HOME = '/home/usuario';
const MD5_EMPTY = 'd41d8cd98f00b204e9800998ecf8427e';
const MD5_ABC = '900150983cd24fb0d6963f7d28e17f72';
const SHA_EMPTY = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
const SHA_ABC = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd(HOME);
  store.createFile(`${HOME}/abc.txt`, 'abc');
  store.createFile(`${HOME}/vacio.txt`, '');
});

describe('md5sum', () => {
  it('hashes conocidos (vector vacío y abc)', () => {
    expect(executeCommand('md5sum vacio.txt').stdout.trim()).toBe(`${MD5_EMPTY}  vacio.txt`);
    expect(executeCommand('md5sum abc.txt').stdout.trim()).toBe(`${MD5_ABC}  abc.txt`);
  });

  it('-b marca binario con *; --tag formato BSD', () => {
    expect(executeCommand('md5sum -b abc.txt').stdout.trim()).toBe(`${MD5_ABC} *abc.txt`);
    expect(executeCommand('md5sum --tag abc.txt').stdout.trim()).toBe(`MD5 (abc.txt) = ${MD5_ABC}`);
  });

  it('desde stdin (pipe y EOF)', () => {
    expect(executeCommand("printf abc | md5sum").stdout).toContain(MD5_ABC);
    expect(executeCommand("printf '' | md5sum").stdout).toContain(MD5_EMPTY);
  });

  it('-c verifica: OK si coincide, FAILED y exit 1 si no', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/sumas.txt`, `${MD5_ABC}  abc.txt\n`);
    const ok = executeCommand('md5sum -c sumas.txt');
    expect(ok.exitCode).toBe(0);
    expect(ok.stdout).toContain('abc.txt: OK');
    store.createFile(`${HOME}/malas.txt`, `${'0'.repeat(32)}  abc.txt\n`);
    const bad = executeCommand('md5sum -c malas.txt');
    expect(bad.exitCode).toBe(1);
    expect(bad.stdout).toContain('abc.txt: FAILED');
  });

  it('archivo inexistente: exit 1 con mensaje', () => {
    const r = executeCommand('md5sum noexiste123.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('noexiste123.txt');
  });
});

describe('sha256sum', () => {
  it('hashes conocidos (vector vacío y abc)', () => {
    expect(executeCommand('sha256sum vacio.txt').stdout.trim()).toBe(`${SHA_EMPTY}  vacio.txt`);
    expect(executeCommand('sha256sum abc.txt').stdout.trim()).toBe(`${SHA_ABC}  abc.txt`);
  });

  it('-c por stdin con el formato generado', () => {
    const gen = executeCommand('sha256sum abc.txt').stdout;
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/sumas256.txt`, gen);
    const ok = executeCommand('sha256sum -c sumas256.txt');
    expect(ok.exitCode).toBe(0);
    expect(ok.stdout).toContain('abc.txt: OK');
  });

  it('mismo contenido en dos archivos da el mismo hash; distinto, no', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/copia.txt`, 'abc');
    store.createFile(`${HOME}/otro.txt`, 'abd');
    const h = (f: string) => executeCommand(`sha256sum ${f}`).stdout.split(' ')[0];
    expect(h('abc.txt')).toBe(h('copia.txt'));
    expect(h('abc.txt')).not.toBe(h('otro.txt'));
  });
});
