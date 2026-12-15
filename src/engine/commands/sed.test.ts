import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

const HOME = '/home/usuario';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd(HOME);
  store.createFile(`${HOME}/notas.txt`, 'hola mundo\nerror grave\nHOLA de nuevo\n chau\n'.replace(' chau', 'chau'));
});

describe('sed (Fase 5)', () => {
  it('sustitución básica sobre archivo, a stdout', () => {
    const r = executeCommand("sed 's/mundo/linus/' notas.txt");
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('hola linus');
    expect(r.stdout).not.toContain('mundo');
  });

  it('desde stdin por pipeline', () => {
    const r = executeCommand("echo hola mundo | sed 's/mundo/linus/'");
    expect(r.stdout.trim()).toBe('hola linus');
  });

  it('-i edita en el lugar sin imprimir; -i.bak deja respaldo', () => {
    const store = useTerminalStore.getState();
    const r = executeCommand("sed -i 's/mundo/linus/' notas.txt");
    expect(r.stdout).toBe('');
    expect(store.readFile(`${HOME}/notas.txt`)).toContain('hola linus');
    executeCommand("sed -i.bak 's/grave/leve/' notas.txt");
    expect(store.readFile(`${HOME}/notas.txt`)).toContain('error leve');
    expect(store.readFile(`${HOME}/notas.txt.bak`)).toContain('error grave');
  });

  it('-i sin archivo: error explícito', () => {
    const r = executeCommand("echo hola | sed -i 's/a/b/'");
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('-i');
  });

  it('-n con p solo imprime las líneas del patrón', () => {
    const r = executeCommand("sed -n '/error/p' notas.txt");
    expect(r.stdout).toBe('error grave\n');
  });

  it('d por número, $ y patrón; rangos numérico, regex y 2,$', () => {
    expect(executeCommand("sed '2d' notas.txt").stdout).not.toContain('error grave');
    expect(executeCommand("sed '$d' notas.txt").stdout).not.toContain('chau');
    expect(executeCommand("sed '/grave/d' notas.txt").stdout).not.toContain('grave');
    expect(executeCommand("sed '2,3d' notas.txt").stdout).toBe('hola mundo\nchau\n');
    expect(executeCommand("sed '2,$d' notas.txt").stdout).toBe('hola mundo\n');
    expect(executeCommand("sed '/hola mundo/,/grave/d' notas.txt").stdout).toBe('HOLA de nuevo\nchau\n');
  });

  it('negación ! y first~step', () => {
    const r = executeCommand("sed '/hola mundo/!d' notas.txt");
    expect(r.stdout).toBe('hola mundo\n');
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/nums.txt`, 'a\nb\nc\nd\ne\n');
    expect(executeCommand("sed '1~2d' nums.txt").stdout).toBe('b\nd\n');
  });

  it('sustitución: g, nth, i, & y grupos BRE \\1', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/rep.txt`, 'aaa 123 HOLA\n');
    expect(executeCommand("sed 's/a/b/g' rep.txt").stdout.trim()).toBe('bbb 123 HOLA');
    expect(executeCommand("sed 's/a/b/2' rep.txt").stdout.trim()).toBe('aba 123 HOLA');
    expect(executeCommand("sed 's/hola/chau/i' rep.txt").stdout.trim()).toBe('aaa 123 chau');
    expect(executeCommand("sed 's/[0-9][0-9]*/(&)/' rep.txt").stdout.trim()).toBe('aaa (123) HOLA');
    expect(executeCommand("sed 's/\\([0-9][0-9]*\\)/[\\1]/' rep.txt").stdout.trim()).toBe('aaa [123] HOLA');
  });

  it('-E interpreta el patrón como extendido', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/ext.txt`, 'abc123def\n');
    expect(executeCommand("sed -E 's/[0-9]+/N/' ext.txt").stdout.trim()).toBe('abcNdef');
    expect(executeCommand("sed -E 's/(abc)(123)/\\2\\1/' ext.txt").stdout.trim()).toBe('123abcdef');
  });

  it('y/// transliteration', () => {
    expect(executeCommand("sed 'y/hola/HOLA/' notas.txt").stdout).toContain('HOLA mundO');
  });

  it('a / i / c de una línea', () => {
    expect(executeCommand("sed '1i PRIMERA' notas.txt").stdout).toContain('PRIMERA\nhola mundo');
    expect(executeCommand("sed '/grave/a DESPUES' notas.txt").stdout).toContain('error grave\nDESPUES');
    expect(executeCommand("sed '/grave/c REEMPLAZO' notas.txt").stdout).toContain('REEMPLAZO');
    expect(executeCommand("sed '/grave/c REEMPLAZO' notas.txt").stdout).not.toContain('grave');
  });

  it('= imprime el número de línea; grupo {p} con -n', () => {
    expect(executeCommand("sed -n '2=' notas.txt").stdout.trim()).toBe('2');
    expect(executeCommand("sed -n '/error/{p}' notas.txt").stdout).toBe('error grave\n');
  });

  it('-e repetible y -f desde archivo de script', () => {
    const store = useTerminalStore.getState();
    const r = executeCommand("sed -e 's/hola/HOLA/' -e 's/mundo/MUNDO/' notas.txt");
    expect(r.stdout).toContain('HOLA MUNDO');
    store.createFile(`${HOME}/script.sed`, 's/grave/leve/\n');
    expect(executeCommand('sed -f script.sed notas.txt').stdout).toContain('error leve');
  });

  it('archivo inexistente y script inválido: exit 1 con mensaje', () => {
    const missing = executeCommand("sed 's/a/b/' noexiste123.txt");
    expect(missing.exitCode).toBe(1);
    expect(missing.stderr).toContain('noexiste123.txt');
    const bad = executeCommand("sed 's/a/b' notas.txt");
    expect(bad.exitCode).toBe(1);
    expect(bad.stderr).toContain('sed');
  });

  it('bloque multilínea a\\ con terminador \\ (inline y -f)', () => {
    const script = '2a\\\ninsertA\ninsertB\n\\';
    const r = executeCommand(`sed '${script}' notas.txt`);
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('error grave\ninsertA\ninsertB\nHOLA de nuevo');
  });

  it('bloque i\\ multilínea: quita espacios iniciales salvo escapados', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/bloque.sed`, '1i\\\n   PRIMERA\n\\  SEGUNDA\n\\\n');
    const r = executeCommand('sed -f bloque.sed notas.txt');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('PRIMERA\n  SEGUNDA\nhola mundo');
  });

  it('c por rango imprime el texto UNA sola vez (numérico y regex)', () => {
    const num = executeCommand("sed '2,3c REEMPLAZO' notas.txt");
    expect(num.stdout).toBe('hola mundo\nREEMPLAZO\nchau\n');
    const re = executeCommand("sed '/hola mundo/,/error grave/c CAMBIO' notas.txt");
    expect(re.stdout).toBe('CAMBIO\nHOLA de nuevo\nchau\n');
    const block = executeCommand("sed '2,3c\\\nLINEA1\nLINEA2\n\\' notas.txt");
    expect(block.stdout).toBe('hola mundo\nLINEA1\nLINEA2\nchau\n');
  });

  it('bloque multilínea inline dentro de un script .sh', () => {
    const store = useTerminalStore.getState();
    const sh = ['#!/bin/bash', "sed '2a\\", 'insertA', 'insertB', "\\' notas.txt", ''].join('\n');
    store.createFile(`${HOME}/s.sh`, sh);
    const r = executeCommand('bash s.sh');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('error grave\ninsertA\ninsertB\nHOLA de nuevo');
  });

  it('archivo sin permiso de lectura: Permission denied', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/secreto.txt`, 'secreto\n');
    const node = store.getNode(`${HOME}/secreto.txt`)!;
    store.setNode(`${HOME}/secreto.txt`, { ...node, permissions: { owner: 'usuario', group: 'usuarios', mode: '------' } });
    const r = executeCommand("sed 's/secreto/x/' secreto.txt");
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Permission denied');
  });
});
