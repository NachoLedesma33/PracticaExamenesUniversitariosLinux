import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

const HOME = '/home/usuario';

function setPerms(path: string, mode: string, owner = 'usuario', group = 'usuarios') {
  const store = useTerminalStore.getState();
  const node = store.getNode(path)!;
  store.setNode(path, { ...node, permissions: { owner, group, mode } });
}

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd(HOME);
  store.createFile(`${HOME}/ok.sh`, '#!/bin/bash\necho OKSCRIPT\n');
  setPerms(`${HOME}/ok.sh`, 'rwxr-xr-x');
  store.createFile(`${HOME}/noexec.sh`, '#!/bin/bash\necho OKSCRIPT\n');
  setPerms(`${HOME}/noexec.sh`, 'rw-r--r--');
  store.createFile(`${HOME}/soloexec.sh`, '#!/bin/bash\necho OKSCRIPT\n');
  setPerms(`${HOME}/soloexec.sh`, '--x--x--x');
  store.createFile(`${HOME}/sinlectura.sh`, '#!/bin/bash\necho OKSCRIPT\n');
  setPerms(`${HOME}/sinlectura.sh`, '------');
  store.createFile(`${HOME}/secreto.txt`, 'SECRETO\n');
  setPerms(`${HOME}/secreto.txt`, '------');
  store.createFile(`${HOME}/origen.txt`, 'ORIGEN\n');
  store.createDir(`${HOME}/carpeta`);
  store.createDir(`${HOME}/rodir`);
  store.createFile(`${HOME}/rofile.txt`, 'ROFILE\n');
  setPerms(`${HOME}/rodir`, 'rwxr-xr-x', 'root', 'root');
  setPerms(`${HOME}/rofile.txt`, 'r--r--r--', 'root', 'root');
});

describe('F7 ejecución de scripts: permisos y tipo antes de correr', () => {
  it('./script sin +x: exit 126 Permiso denegado', () => {
    const r = executeCommand('./noexec.sh');
    expect(r.exitCode).toBe(126);
    expect(r.stderr).toContain('Permiso denegado');
    expect(r.stdout).toBe('');
  });

  it('./script con +x pero sin lectura: el intérprete no puede leerlo (126)', () => {
    const r = executeCommand('./soloexec.sh');
    expect(r.exitCode).toBe(126);
    expect(r.stderr).toContain('Permiso denegado');
  });

  it('./script con +x y lectura corre', () => {
    const r = executeCommand('./ok.sh');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('OKSCRIPT\n');
  });

  it('bash/sh/source sobre archivo sin lectura: Permission denied, no ejecuta', () => {
    for (const cmd of ['bash sinlectura.sh', 'sh sinlectura.sh', 'source sinlectura.sh', '. sinlectura.sh']) {
      const r = executeCommand(cmd);
      expect(r.exitCode, cmd).toBe(126);
      expect(r.stderr, cmd).toContain('Permission denied');
      expect(r.stdout, cmd).toBe('');
    }
  });

  it('bash no necesita +x, solo lectura', () => {
    const r = executeCommand('bash noexec.sh');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('OKSCRIPT\n');
  });

  it('ejecutar un directorio: Es un directorio (126), no "no existe"', () => {
    for (const cmd of ['./carpeta', 'bash carpeta', 'source carpeta']) {
      const r = executeCommand(cmd);
      expect(r.exitCode, cmd).toBe(126);
      expect(r.stderr, cmd).toContain('Es un directorio');
    }
  });

  it('path a través de un archivo: No es un directorio', () => {
    const r = executeCommand('bash origen.txt/hijo');
    expect(r.exitCode).toBe(126);
    expect(r.stderr).toContain('No es un directorio');
  });

  it('script en subdirectorio sin ./ también se valida y corre', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/scripts`);
    store.createFile(`${HOME}/scripts/run`, '#!/bin/bash\necho ENSUBDIR\n');
    setPerms(`${HOME}/scripts/run`, 'rw-r--r--');
    expect(executeCommand('scripts/run').exitCode).toBe(126);
    setPerms(`${HOME}/scripts/run`, 'rwxr-xr-x');
    const r = executeCommand('scripts/run');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('ENSUBDIR\n');
  });

  it('/bin/ls despacha al comando ls; sin +x da Permission denied (126)', () => {
    const direct = executeCommand('/bin/ls');
    expect(direct.exitCode).toBe(0);
    expect(direct.stdout).toBe(executeCommand('ls').stdout);
    expect(executeCommand('/bin/ls | grep notas').stdout).toContain('notas.txt');

    setPerms('/bin/ls', 'rw-r--r--');
    const denied = executeCommand('/bin/ls');
    expect(denied.exitCode).toBe(126);
    expect(denied.stderr).toContain('Permission denied');
  });
});

describe('F7 lectura: archivo ilegible no se procesa ni se inventa', () => {
  it('cp no copia un archivo sin lectura y no crea el destino', () => {
    const store = useTerminalStore.getState();
    const r = executeCommand('cp secreto.txt copia-secreto.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Permission denied');
    expect(store.nodeExists(`${HOME}/copia-secreto.txt`)).toBe(false);
  });

  it('cp -r con un archivo interno ilegible: error antes de copiar', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/coninterno`);
    store.createFile(`${HOME}/coninterno/interno.txt`, 'X\n');
    setPerms(`${HOME}/coninterno/interno.txt`, '------');
    const r = executeCommand('cp -r coninterno respaldo-interno');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Permission denied');
    expect(store.nodeExists(`${HOME}/respaldo-interno`)).toBe(false);
  });

  it('gzip no comprime un archivo sin lectura; sobre un directorio dice Es un directorio', () => {
    const store = useTerminalStore.getState();
    const unreadable = executeCommand('gzip secreto.txt');
    expect(unreadable.exitCode).toBe(1);
    expect(unreadable.stderr).toContain('Permission denied');
    expect(store.nodeExists(`${HOME}/secreto.txt`)).toBe(true);
    expect(store.nodeExists(`${HOME}/secreto.txt.gz`)).toBe(false);

    const dir = executeCommand('gzip carpeta');
    expect(dir.exitCode).toBe(1);
    expect(dir.stderr).toContain('Es un directorio');
  });

  it('zip/tar no incluyen archivos sin lectura ni crean el archivo', () => {
    const store = useTerminalStore.getState();
    const z = executeCommand('zip salida.zip secreto.txt');
    expect(z.exitCode).toBe(1);
    expect(z.stderr).toContain('Permission denied');
    expect(store.nodeExists(`${HOME}/salida.zip`)).toBe(false);

    const t = executeCommand('tar -czf salida.tar.gz secreto.txt');
    expect(t.exitCode).toBe(1);
    expect(t.stderr).toContain('Permission denied');
    expect(store.nodeExists(`${HOME}/salida.tar.gz`)).toBe(false);
  });

  it('tar -tf sobre texto plano o ilegible: error, nunca listado simulado', () => {
    const plain = executeCommand('tar -tf origen.txt');
    expect(plain.exitCode).toBe(1);
    expect(plain.stderr).toContain('no parece un archivo tar');
    expect(plain.stdout).toBe('');

    const unreadable = executeCommand('tar -tf secreto.txt');
    expect(unreadable.exitCode).toBe(1);
    expect(unreadable.stderr).toContain('Permission denied');
  });

  it('split y lpr no procesan un archivo sin lectura', () => {
    const store = useTerminalStore.getState();
    const s = executeCommand('split -l 1 secreto.txt parte_');
    expect(s.exitCode).toBe(1);
    expect(s.stderr).toContain('Permission denied');
    expect(store.nodeExists(`${HOME}/parte_aa`)).toBe(false);

    const l = executeCommand('lpr secreto.txt');
    expect(l.exitCode).toBe(1);
    expect(l.stderr).toContain('Permission denied');
    expect(store.printQueue).toEqual([]);
  });

  it("awk con archivo: valida existencia y lectura antes de procesar", () => {
    const missing = executeCommand("awk '{print $1}' nope-f7.txt");
    expect(missing.exitCode).toBe(2);
    expect(missing.stderr).toContain('No existe');

    const unreadable = executeCommand("awk '{print $1}' secreto.txt");
    expect(unreadable.exitCode).toBe(2);
    expect(unreadable.stderr).toContain('Permission denied');
  });
});

describe('F7 dd: valida origen y destino antes de escribir', () => {
  it('origen inexistente o ilegible: error sin crear el destino', () => {
    const store = useTerminalStore.getState();
    const missing = executeCommand('dd if=nope.txt of=salida-dd.txt');
    expect(missing.exitCode).toBe(1);
    expect(missing.stderr).toContain('No existe');
    expect(store.nodeExists(`${HOME}/salida-dd.txt`)).toBe(false);

    const unreadable = executeCommand('dd if=secreto.txt of=salida-dd.txt');
    expect(unreadable.exitCode).toBe(1);
    expect(unreadable.stderr).toContain('Permission denied');
    expect(store.nodeExists(`${HOME}/salida-dd.txt`)).toBe(false);
  });

  it('destino en directorio sin escritura o archivo sin escritura: Permission denied', () => {
    const store = useTerminalStore.getState();
    const toRodir = executeCommand('dd if=origen.txt of=rodir/salida.txt');
    expect(toRodir.exitCode).toBe(1);
    expect(toRodir.stderr).toContain('Permission denied');
    expect(store.nodeExists(`${HOME}/rodir/salida.txt`)).toBe(false);

    const overRo = executeCommand('dd if=origen.txt of=rofile.txt');
    expect(overRo.exitCode).toBe(1);
    expect(overRo.stderr).toContain('Permission denied');
    expect(store.readFile(`${HOME}/rofile.txt`)).toBe('ROFILE\n');
  });

  it('copia real con conteo de bytes honesto', () => {
    const store = useTerminalStore.getState();
    const r = executeCommand('dd if=origen.txt of=copia-dd.txt');
    expect(r.exitCode).toBe(0);
    expect(store.readFile(`${HOME}/copia-dd.txt`)).toBe('ORIGEN\n');
    expect(r.stdout).toContain('7 bytes');
  });

  it('if=/dev/zero genera bs*count bytes', () => {
    const store = useTerminalStore.getState();
    const r = executeCommand('dd if=/dev/zero of=ceros.bin bs=4 count=3');
    expect(r.exitCode).toBe(0);
    expect(store.readFile(`${HOME}/ceros.bin`)).toBe('\0'.repeat(12));
    expect(r.stdout).toContain('12 bytes');
    expect(r.stdout).toContain('3+0');
  });
});

describe('F7 escritura: destino no escribible avisa antes de actuar', () => {
  it('zip/split/ln a un directorio solo-lectura: Permission denied', () => {
    const store = useTerminalStore.getState();
    const z = executeCommand('zip rodir/salida.zip origen.txt');
    expect(z.exitCode).toBe(1);
    expect(z.stderr).toContain('Permission denied');
    expect(store.nodeExists(`${HOME}/rodir/salida.zip`)).toBe(false);

    const s = executeCommand('split -l 1 origen.txt rodir/parte_');
    expect(s.exitCode).toBe(1);
    expect(s.stderr).toContain('Permission denied');

    const l = executeCommand('ln -s origen.txt rodir/link.txt');
    expect(l.exitCode).toBe(1);
    expect(l.stderr).toContain('Permission denied');
    expect(store.nodeExists(`${HOME}/rodir/link.txt`)).toBe(false);
  });

  it('ln no sobrescribe sin -f; con -f reemplaza', () => {
    const store = useTerminalStore.getState();
    store.createFile(`${HOME}/existente.txt`, 'VIEJO\n');
    const denied = executeCommand('ln -s origen.txt existente.txt');
    expect(denied.exitCode).toBe(1);
    expect(denied.stderr).toContain('Archivo ya existe');
    expect(store.readFile(`${HOME}/existente.txt`)).toBe('VIEJO\n');

    expect(executeCommand('ln -sf origen.txt existente.txt').exitCode).toBe(0);
    expect(store.getNode(`${HOME}/existente.txt`)?.type).toBe('l');
  });

  it('ln duro a un directorio: error de tipo', () => {
    const r = executeCommand('ln carpeta hardcarpeta');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Es un directorio');
  });

  it('touch sobre archivo ajeno sin escritura: Permission denied; sobre el propio 444 sí', () => {
    const store = useTerminalStore.getState();
    const denied = executeCommand('touch rofile.txt');
    expect(denied.exitCode).toBe(1);
    expect(denied.stderr).toContain('Permission denied');

    store.createFile(`${HOME}/propio444.txt`, 'x');
    setPerms(`${HOME}/propio444.txt`, 'r--r--r--');
    expect(executeCommand('touch propio444.txt').exitCode).toBe(0);
  });

  it('touch con padre inexistente: No existe (no Permission denied genérico)', () => {
    const r = executeCommand('touch /noexiste123/x.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No existe el archivo o el directorio');
  });

  it('mkdir a través de un archivo: No es un directorio', () => {
    const r = executeCommand('mkdir origen.txt/hijo');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No es un directorio');
  });

  it('unzip sobre archivo sin lectura o extracción a dir. sin escritura: Permission denied', () => {
    executeCommand('zip buenu.zip origen.txt');
    setPerms(`${HOME}/buenu.zip`, '------');
    const unreadable = executeCommand('unzip buenu.zip');
    expect(unreadable.exitCode).toBe(1);
    expect(unreadable.stderr).toContain('Permission denied');

    setPerms(`${HOME}/buenu.zip`, 'rw-r--r--');
    const toRodir = executeCommand('unzip buenu.zip -d rodir');
    expect(toRodir.exitCode).toBe(1);
    expect(toRodir.stderr).toContain('Permission denied');
  });

  it('du sobre directorio sin lectura/traversal: Permission denied', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/dirprivado`);
    setPerms(`${HOME}/dirprivado`, '------');
    const r = executeCommand('du dirprivado');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Permission denied');
  });
});

describe('F7 sistema: dispositivos, swap y cuotas validados', () => {
  it('mount valida origen, destino y montaje duplicado', () => {
    const missingSrc = executeCommand('mount /dev/nope123 /tmp');
    expect(missingSrc.exitCode).toBe(1);
    expect(missingSrc.stderr).toContain('No existe');

    const missingDst = executeCommand('mount tmpfs /nope-mnt-123');
    expect(missingDst.exitCode).toBe(1);
    expect(missingDst.stderr).toContain('No existe');

    const fileDst = executeCommand('mount tmpfs notas.txt');
    expect(fileDst.exitCode).toBe(1);
    expect(fileDst.stderr).toContain('No es un directorio');

    const dup = executeCommand('mount tmpfs /tmp');
    expect(dup.exitCode).toBe(1);
    expect(dup.stderr).toContain('ya está montado');
  });

  it('mkswap/swapon/swapoff: existencia, tipo y activación previa', () => {
    const store = useTerminalStore.getState();
    expect(executeCommand('mkswap nope.img').exitCode).toBe(1);
    expect(executeCommand('mkswap nope.img').stderr).toContain('No existe');
    expect(executeCommand('mkswap carpeta').stderr).toContain('Es un directorio');

    store.createFile(`${HOME}/filesw`, '\0'.repeat(2048));
    expect(executeCommand(`swapon ${HOME}/filesw`).exitCode).toBe(1);
    expect(executeCommand(`swapon ${HOME}/filesw`).stderr).toContain('no es un área de swap');

    expect(executeCommand(`mkswap filesw 2`).exitCode).toBe(0);
    expect(executeCommand(`swapon filesw`).exitCode).toBe(0);
    expect(executeCommand('swapon -s').stdout).toContain('filesw');

    expect(executeCommand('swapoff filesw').exitCode).toBe(0);
    const again = executeCommand('swapoff filesw');
    expect(again.exitCode).toBe(1);
    expect(again.stderr).toContain('no está activado');

    expect(executeCommand('swapoff nope.img').exitCode).toBe(1);
  });

  it('quota valida el usuario; mke2fs/fdisk validan el dispositivo', () => {
    const q = executeCommand('quota -u fantasma123');
    expect(q.exitCode).toBe(1);
    expect(q.stderr).toContain('No existe');
    expect(executeCommand('quota -u usuario').exitCode).toBe(0);

    const mk = executeCommand('mke2fs origen.txt');
    expect(mk.exitCode).toBe(1);
    expect(mk.stderr).toContain('No es un dispositivo de bloque');

    const fd = executeCommand('fdisk /dev/nope123');
    expect(fd.exitCode).toBe(1);
    expect(fd.stderr).toContain('No existe');
  });

  it('which sin resultado: exit 1, el mensaje va a stderr (stdout limpio para pipes)', () => {
    const r = executeCommand('which nopecomando123');
    expect(r.exitCode).toBe(1);
    expect(r.stdout).not.toContain('no encontrado');
    expect(r.stderr).toContain('no encontrado');
  });
});
