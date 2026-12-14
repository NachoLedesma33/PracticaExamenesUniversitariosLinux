import { describe, it, expect, beforeEach } from 'vitest';
import { runScriptText } from './interpreter';
import { useTerminalStore } from '../../store/useTerminalStore';

describe('script interpreter', () => {
  beforeEach(() => {
    useTerminalStore.getState().resetFS();
  });

  it('expands positional params and $#', () => {
    const r = runScriptText('#!/bin/bash\necho "Script: $0"\necho "Cantidad: $#"\necho "Primero: $1"\n', {
      scriptName: './script.sh', args: ['hola'],
    });
    expect(r.stdout).toContain('Script: ./script.sh');
    expect(r.stdout).toContain('Cantidad: 1');
    expect(r.stdout).toContain('Primero: hola');
    expect(r.exitCode).toBe(0);
  });

  it('if with test -f/-w and exit 1 without args', () => {
    const script = `if [ $# -ne 1 ]; then
  echo "Uso: $0 archivo"
  exit 1
fi
if [ -f "$1" ] && [ -w "$1" ]; then
  echo "Archivo válido"
else
  echo "No es archivo regular o no tiene escritura"
fi
`;
    const sin = runScriptText(script, { scriptName: './valida.sh', args: [] });
    expect(sin.stdout).toContain('Uso:');
    expect(sin.exitCode).toBe(1);

    const ok = runScriptText(script, { scriptName: './valida.sh', args: ['/home/usuario/datos.txt'] });
    expect(ok.stdout).toContain('Archivo válido');

    const dir = runScriptText(script, { scriptName: './valida.sh', args: ['/home/usuario'] });
    expect(dir.stdout).toContain('No es archivo regular');
  });

  it('read -p with elif chain', () => {
    const script = `read -p "Número: " n
if [ "$n" -gt 0 ]; then
  echo "positivo"
elif [ "$n" -eq 0 ]; then
  echo "cero"
else
  echo "negativo"
fi
`;
    expect(runScriptText(script, { scriptName: 's.sh', args: [], inputQueue: ['5'] }).stdout).toContain('positivo');
    expect(runScriptText(script, { scriptName: 's.sh', args: [], inputQueue: ['0'] }).stdout).toContain('cero');
    expect(runScriptText(script, { scriptName: 's.sh', args: [], inputQueue: ['-3'] }).stdout).toContain('negativo');
  });

  it('default value and length ${var:-def} ${#var}', () => {
    const script = `entorno=\${ENTORNO:-produccion}
echo "$entorno"
echo \${#entorno}
`;
    const r = runScriptText(script, { scriptName: 's.sh', args: [] });
    expect(r.stdout).toContain('produccion');
    expect(r.stdout).toContain('10');
  });

  it('while+case menu with break', () => {
    const script = `while true; do
  echo "1) listar  2) salir"
  read op
  case $op in
    1) ls /home/usuario ;;
    2) break ;;
    *) echo "Opción inválida" ;;
  esac
done
echo "fin"
`;
    const r = runScriptText(script, { scriptName: 's.sh', args: [], inputQueue: ['x', '1', '2'] });
    expect(r.stdout).toContain('Opción inválida');
    expect(r.stdout).toContain('datos.txt');
    expect(r.stdout).toContain('fin');
  });

  it('for loop over "$@" with grep -q', () => {
    const script = `for u in "$@"; do
  if grep -q "^$u:" /etc/passwd; then
    echo "$u ya existe"
  else
    echo "$u disponible"
  fi
done
`;
    const r = runScriptText(script, { scriptName: 's.sh', args: ['usuario', 'ana'] });
    expect(r.stdout).toContain('usuario ya existe');
    expect(r.stdout).toContain('ana disponible');
  });

  it('arithmetic and command substitution percentage', () => {
    const script = `reg=5
total=8
echo "$((reg * 100 / total))%"
n=$(find /home/usuario -maxdepth 1 -type f | wc -l)
echo "archivos=$n"
`;
    const r = runScriptText(script, { scriptName: 's.sh', args: [] });
    expect(r.stdout).toContain('62%');
    expect(r.stdout).toMatch(/archivos=\d+/);
  });

  it('until loop reads until valid dir', () => {
    const script = `until [ -d "$dir" ]; do
  read -p "Directorio: " dir
done
echo "Directorio válido: $dir"
`;
    const r = runScriptText(script, { scriptName: 's.sh', args: [], inputQueue: ['/noexiste', '/tmp'] });
    expect(r.stdout).toContain('Directorio válido: /tmp');
  });

  it('$? reflects last exit code', () => {
    const script = `ls /noexiste
echo "fallo=$?"
ls /
echo "exito=$?"
`;
    const r = runScriptText(script, { scriptName: 's.sh', args: [] });
    expect(r.stdout).toMatch(/fallo=[1-9]/);
    expect(r.stdout).toContain('exito=0');
  });

  it('detects infinite loop by step limit in while true without break (exits with error eventually)', () => {
    const script = `while true; do
  x=$((x + 1))
done
`;
    const r = runScriptText(script, { scriptName: 's.sh', args: [] });
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('bucle infinito');
  }, 30000);

  it('operadores de validacion nuevos: -v, -a unario, -k, -t, parens y precedencia', () => {
    const script = `v=""
if [ -v v ]; then echo "v-definida"; else echo "mal-v1"; fi
if [ -v noexiste_var ]; then echo "mal-v2"; else echo "v-indefinida"; fi
if [ -a /etc/passwd ]; then echo "a-existe"; else echo "mal-a"; fi
if [ -k /tmp ]; then echo "k-sticky"; else echo "mal-k1"; fi
if [ -k /etc/passwd ]; then echo "mal-k2"; else echo "k-no"; fi
if [ -t 1 ]; then echo "t-tty"; else echo "mal-t1"; fi
if [ -t 9 ]; then echo "mal-t2"; else echo "t-no"; fi
if [ "$v" = "" ]; then echo "igual-vacio"; else echo "mal-eq"; fi
if [ -n x -o -n "" -a -n "" ]; then echo "precedencia-ok"; else echo "precedencia-mal"; fi
if [ ( -f /noexiste -o -n x ) -a -z "" ]; then echo "parens-ok"; else echo "parens-mal"; fi
`;
    const r = runScriptText(script, { scriptName: 's.sh', args: [] });
    for (const ok of ['v-definida', 'v-indefinida', 'a-existe', 'k-sticky', 'k-no', 't-tty', 't-no', 'igual-vacio', 'precedencia-ok', 'parens-ok']) {
      expect(r.stdout).toContain(ok);
    }
    expect(r.stdout).not.toContain('mal-');
    expect(r.stdout).not.toContain('precedencia-mal');
    expect(r.stdout).not.toContain('parens-mal');
  });

  it('[[ ]] extendido: patron glob, regex, &&, ! y -v', () => {
    const script = `x="hola123"
if [[ $x == hola* ]]; then echo "patron"; else echo "patron-mal"; fi
if [[ $x =~ ^[a-z]+[0-9]+$ ]]; then echo "regex"; else echo "regex-mal"; fi
if [[ $x != hola* ]]; then echo "mal-ne"; else echo "ne-ok"; fi
if [[ -z "" && -n "$x" ]]; then echo "and-ok"; else echo "and-mal"; fi
if [[ $x == chau* || -n "$x" ]]; then echo "or-ok"; else echo "or-mal"; fi
if [[ ! -f /noexiste ]]; then echo "not-ok"; else echo "not-mal"; fi
if [[ -v x ]]; then echo "v-ok"; else echo "v-mal"; fi
if [[ -f /etc/passwd && -r /etc/passwd ]]; then echo "fw-ok"; else echo "fw-mal"; fi
`;
    const r = runScriptText(script, { scriptName: 's.sh', args: [] });
    for (const ok of ['patron', 'regex', 'ne-ok', 'and-ok', 'or-ok', 'not-ok', 'v-ok', 'fw-ok']) {
      expect(r.stdout).toContain(ok);
    }
    expect(r.stdout).not.toContain('-mal');
  });

  it('[[ -o ]] refleja set -o / set -eux del script', () => {
    const script = `if [[ -o pipefail ]]; then echo "on1"; else echo "off1"; fi
set -o pipefail
if [[ -o pipefail ]]; then echo "on2"; else echo "off2"; fi
set +o pipefail
if [[ -o pipefail ]]; then echo "on3"; else echo "off3"; fi
set -eux
if [[ -o errexit && -o nounset && -o xtrace ]]; then echo "flags-ok"; else echo "flags-mal"; fi
`;
    const r = runScriptText(script, { scriptName: 's.sh', args: [] });
    expect(r.stdout).toContain('off1');
    expect(r.stdout).toContain('on2');
    expect(r.stdout).toContain('off3');
    expect(r.stdout).toContain('flags-ok');
    expect(r.stdout).not.toContain('on1');
    expect(r.stdout).not.toContain('off2');
    expect(r.stdout).not.toContain('on3');
  });
});
