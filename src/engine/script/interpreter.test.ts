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
});
