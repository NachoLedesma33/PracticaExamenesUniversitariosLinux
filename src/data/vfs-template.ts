import type { VFS, VFSNode } from '../types';
import { defaultPerms } from '../utils';
import { bootTimeMs } from '../utils/sim-clock';

let inodeCounter = 2;

const TEMPLATE_NOW = Date.now();
let stampCounter = 1;

/** Tiempos escalonados (horas hacia atrás) para que `ls -t` y `find -mtime` tengan datos. */
function stamp(hoursAgo?: number): { mtime: number; atime: number; ctime: number } {
  const h = hoursAgo ?? stampCounter++;
  const t = TEMPLATE_NOW - h * 3600000;
  return { mtime: t, atime: t, ctime: t };
}

function nextInode(): number {
  return inodeCounter++;
}

function d(name: string, children: Record<string, VFSNode>, isRoot = false): VFSNode {
  return { name, type: 'd', permissions: defaultPerms('d', isRoot), children, inode: nextInode(), ...stamp() };
}

function f(name: string, content = ''): VFSNode {
  return { name, type: '-', permissions: defaultPerms('-'), content, inode: nextInode(), ...stamp() };
}

function fPerm(name: string, content: string, mode: string): VFSNode {
  return { name, type: '-', permissions: { owner: 'usuario', group: 'usuarios', mode }, content, inode: nextInode(), ...stamp() };
}

function devNode(name: string, type: 'b' | 'c'): VFSNode {
  return { name, type, permissions: defaultPerms(type, true), content: '', inode: nextInode(), ...stamp(24) };
}

function specialNode(name: string, type: 'p' | 's'): VFSNode {
  return { name, type, permissions: defaultPerms(type, true), inode: nextInode(), ...stamp(24) };
}

const HOME: VFSNode = d('home', {
  alumno20: d('alumno20', {
    'docs': f('docs', 'Documentos de alumno20.\n'),
    'datos.txt': f('datos.txt', 'contenido de datos de alumno20\n'),
  }),
  usuario: d('usuario', {
    'num10': f('num10', '12\n56\n'),
    'nuevonum': f('nuevonum', '12\n34\n56\n'),
    'respaldo.tar': f('respaldo.tar', '[contenido tar simulado]'),
    'datos.zip': f('datos.zip', '[zip archive containing: README.txt, datos.csv]'),
    'proyecto.zip': f('proyecto.zip', '[zip archive containing: index.html, style.css, script.js]'),
    'notas.txt': f('notas.txt', 'Apuntes de la materia Sistemas Operativos.'),
    'script.sh': f('script.sh', '#!/bin/bash\necho "Hola mundo"\n'),
    'archi350': fPerm('archi350', 'contenido de archi350\n', 'rwx------'),
    'archi520': fPerm('archi520', 'contenido de archi520\n', 'rwx------'),
    documentos: d('documentos', {
      'notas.txt': f('notas.txt', 'Apuntes de la materia Sistemas Operativos.'),
      'tareas.md': f('tareas.md', '# Tareas\n- Practicar comandos Linux\n- Estudiar permisos\n'),
    }),
    descargas: d('descargas', {
      'linux-commands.pdf': f('linux-commands.pdf', '[contenido del pdf simulado]'),
      'script.sh': f('script.sh', '#!/bin/bash\necho "Hola mundo"\n'),
    }),
    proyectos: d('proyectos', {
      'webapp': d('webapp', {
        'index.html': f('index.html', '<h1>Hola</h1>'),
        'style.css': f('style.css', 'body { color: red; }'),
      }),
      'README.md': f('README.md', '# Mi Proyecto\n'),
    }),
    dire: d('dire', {
      lista: d('lista', {
        'archivo1.txt': f('archivo1.txt', 'contenido del archivo 1\n'),
        'archivo2.txt': f('archivo2.txt', 'contenido del archivo 2\n'),
        'script.sh': fPerm('script.sh', '#!/bin/bash\necho "hola"\n', 'rwxr-xrwx'),
        'datos.csv': fPerm('datos.csv', 'a,b,c\n1,2,3\n', 'rwxrwxrwx'),
      }),
      grupo: d('grupo', {}),
      let10: f('let10', 'a\nb\nc\nd\ne\nf\ng\nh\ni\nj\n'),
    }, false),
    dire1: d('dire1', {}),
    dire2: d('dire2', {}),
    dire3: d('dire3', {}),
    numeros: f('numeros', '12\n34\n56\n'),
    letras: f('letras', 'a\nb\nc\nd\ne\nf\ng\nh\ni\nj\nk\nl\nm\nn\nñ\no\np\nq\nr\ns\nt\nu\nv\nw\nx\ny\nz\n'),
    notas: f('notas', 'apellido 85 regular\ngonzalez 75 promocion\nmartinez 90 promocion\nlopez 60 regular\nperez 55 libre\n'),
    texto: fPerm('texto', 'contenido de texto\n', 'rwx------'),
    archi100: fPerm('archi100', 'contenido de archi100\n', 'rwx------'),
    texto20: fPerm('texto20', 'contenido de texto20\n', 'rwx------'),
    archi10: fPerm('archi10', 'contenido archi10\n', 'rwx------'),
    archi20: fPerm('archi20', 'contenido archi20\n', 'rwx------'),
    archi30: fPerm('archi30', 'contenido archi30\n', 'rwx------'),
    archi40: fPerm('archi40', 'contenido archi40\n', 'rwx------'),
    texto30: fPerm('texto30', 'contenido texto30\n', 'rwx------'),
    texto40: fPerm('texto40', 'contenido texto40\n', 'rwx------'),
    reporte: f('reporte.txt', 'reporte de ejemplo\n'),
    '.bashrc': f('.bashrc', 'export PS1=\'\\u@\\h:\\w\\$ \'\nalias ll="ls -la"\n'),
    'practica.txt': f('practica.txt', 'Contenido de práctica para comandos.'),
    'datos.csv': f('datos.csv', 'nombre,edad,ciudad\nJuan,30,Buenos Aires\nMaria,25,Cordoba\nPedro,35,Rosario\n'),
    'datos.txt': f('datos.txt', 'linea 1: hola\nlinea 2: mundo\nlinea 3: test\nlinea 4: ejemplo\n'),
    'enlace_datos': { name: 'enlace_datos', type: 'l', permissions: defaultPerms('l'), inode: nextInode(), linkTarget: '/home/usuario/datos.txt', ...stamp() },
  }),
});

const CRON_BACKUP: VFSNode = f('backup-diario', '#!/bin/sh\n# Backup diario de los documentos del usuario\ntar -czf /tmp/backup-$(date +%F).tar.gz /home/usuario/documentos\n');
CRON_BACKUP.permissions = { owner: 'root', group: 'root', mode: 'rwxr-xr-x' };

const ETC: VFSNode = d('etc', {
  'passwd': f('passwd', 'root:x:0:0:root:/root:/bin/bash\nusuario:x:1000:1000:Usuario,,,:/home/usuario:/bin/bash\n'),
  'shadow': f('shadow', 'root:$6$xyz:19700:0:99999:7:::\nusuario:$6$abc:19700:0:99999:7:::\n'),
  'hostname': f('hostname', 'sopractica\n'),
  'os-release': f('os-release', 'NAME="SO-practica"\nVERSION="1.0"\nID=sopractica\n'),
  'group': f('group', 'root:x:0:\nusuarios:x:100:usuario\nalumnos10:x:210:\nalu20:x:340:\ncurso:x:500:\n'),
  'hosts': f('hosts', '127.0.0.1 localhost\n127.0.1.1 sopractica\n::1 localhost ip6-localhost ip6-loopback\n'),
  'fstab': f('fstab', '# /etc/fstab: tabla de sistemas de archivos\nUUID=1111-2222 / ext4 defaults 0 1\nUUID=3333-4444 /home ext4 defaults 0 2\ntmpfs /tmp tmpfs defaults 0 0\n'),
  'motd': f('motd', 'Bienvenido a sopractica (entorno de practica de Sistemas Operativos).\nUltimo acceso: ver /var/log/auth.log\n'),
  'shells': f('shells', '/bin/sh\n/bin/bash\n/bin/dash\n/usr/bin/rbash\n'),
  'resolv.conf': f('resolv.conf', 'nameserver 8.8.8.8\nnameserver 1.1.1.1\n'),
  'sysctl.conf': f('sysctl.conf', '# Parametros del kernel\nvm.swappiness = 10\nnet.ipv4.ip_forward = 0\n'),
  'cron.d': d('cron.d', {
    'backup-diario': CRON_BACKUP,
  }, true),
}, true);

const BIN: VFSNode = d('bin', {
  'bash': f('bash', '[binario simulado]'),
  'ls': f('ls', '[binario simulado]'),
  'cat': f('cat', '[binario simulado]'),
  'grep': f('grep', '[binario simulado]'),
  'more': f('more', '[binario simulado]'),
  'cut': f('cut', '[binario simulado]'),
  'wc': f('wc', '[binario simulado]'),
  'cmp': f('cmp', '[binario simulado]'),
  'ln': f('ln', '[binario simulado]'),
  'chgrp': f('chgrp', '[binario simulado]'),
  'chmod': f('chmod', '[binario simulado]'),
  'chown': f('chown', '[binario simulado]'),
  'cp': f('cp', '[binario simulado]'),
  'dd': f('dd', '[binario simulado]'),
  'df': f('df', '[binario simulado]'),
  'echo': f('echo', '[binario simulado]'),
  'env': f('env', '[binario simulado]'),
  'false': f('false', '[binario simulado]'),
  'head': f('head', '[binario simulado]'),
  'hostname': f('hostname', '[binario simulado]'),
  'id': f('id', '[binario simulado]'),
  'kill': f('kill', '[binario simulado]'),
  'less': f('less', '[binario simulado]'),
  'login': f('login', '[binario simulado]'),
  'logout': f('logout', '[binario simulado]'),
  'lsblk': f('lsblk', '[binario simulado]'),
  'mail': f('mail', '[binario simulado]'),
  'mkdir': f('mkdir', '[binario simulado]'),
  'mount': f('mount', '[binario simulado]'),
  'mv': f('mv', '[binario simulado]'),
  'ps': f('ps', '[binario simulado]'),
  'pwd': f('pwd', '[binario simulado]'),
  'rm': f('rm', '[binario simulado]'),
  'rmdir': f('rmdir', '[binario simulado]'),
  'sed': f('sed', '[binario simulado]'),
  'sh': f('sh', '[binario simulado]'),
  'sort': f('sort', '[binario simulado]'),
  'tail': f('tail', '[binario simulado]'),
  'tar': f('tar', '[binario simulado]'),
  'touch': f('touch', '[binario simulado]'),
  'umount': f('umount', '[binario simulado]'),
  'uname': f('uname', '[binario simulado]'),
  'who': f('who', '[binario simulado]'),
  'whoami': f('whoami', '[binario simulado]'),
  'xargs': f('xargs', '[binario simulado]'),
  'tr': f('tr', '[binario simulado]'),
  'egrep': f('egrep', '[binario simulado]'),
  'fgrep': f('fgrep', '[binario simulado]'),
  'zcat': f('zcat', '[binario simulado]'),
  'split': f('split', '[binario simulado]'),
  'umask': f('umask', '[binario simulado]'),
  'lsattr': f('lsattr', '[binario simulado]'),
  'chattr': f('chattr', '[binario simulado]'),
  'sync': f('sync', '[binario simulado]'),
  'fdisk': f('fdisk', '[binario simulado]'),
  'mke2fs': f('mke2fs', '[binario simulado]'),
  'lpr': f('lpr', '[binario simulado]'),
  'lpq': f('lpq', '[binario simulado]'),
  'lprm': f('lprm', '[binario simulado]'),
  'chsh': f('chsh', '[binario simulado]'),
  'finger': f('finger', '[binario simulado]'),
  'wall': f('wall', '[binario simulado]'),
  'write': f('write', '[binario simulado]'),
  'mesg': f('mesg', '[binario simulado]'),
  'groupdel': f('groupdel', '[binario simulado]'),
  'newgrp': f('newgrp', '[binario simulado]'),
  'adduser': f('adduser', '[binario simulado]'),
  'compress': f('compress', '[binario simulado]'),
  'uncompress': f('uncompress', '[binario simulado]'),
  'yes': f('yes', '[binario simulado]'),
  'basename': f('basename', '[binario simulado]'),
  'dirname': f('dirname', '[binario simulado]'),
  'last': f('last', '[binario simulado]'),
  'md5sum': f('md5sum', '[binario simulado]'),
  'nl': f('nl', '[binario simulado]'),
  'pgrep': f('pgrep', '[binario simulado]'),
  'pkill': f('pkill', '[binario simulado]'),
  'printenv': f('printenv', '[binario simulado]'),
  'rev': f('rev', '[binario simulado]'),
  'seq': f('seq', '[binario simulado]'),
  'sha256sum': f('sha256sum', '[binario simulado]'),
  'tac': f('tac', '[binario simulado]'),
  'true': f('true', '[binario simulado]'),
}, true);
// En un Linux real los binarios de /bin son ejecutables por todos (rwxr-xr-x)
for (const n of Object.values(BIN.children!)) n.permissions.mode = 'rwxr-xr-x';

const DEV: VFSNode = d('dev', {
  'null': devNode('null', 'c'),
  'zero': devNode('zero', 'c'),
  'tty': devNode('tty', 'c'),
  'tty0': devNode('tty0', 'c'),
  'sda': devNode('sda', 'b'),
  'sda1': devNode('sda1', 'b'),
  'sdb': devNode('sdb', 'b'),
  'sdb1': devNode('sdb1', 'b'),
  'sdc': devNode('sdc', 'b'),
  'sdc1': devNode('sdc1', 'b'),
  'sdd': devNode('sdd', 'b'),
  'sde': devNode('sde', 'b'),
  'sdf': devNode('sdf', 'b'),
  'sdg': devNode('sdg', 'b'),
  'sdh': devNode('sdh', 'b'),
  'nvme0n1': devNode('nvme0n1', 'b'),
  'nvme0n1p1': devNode('nvme0n1p1', 'b'),
  'loop0': devNode('loop0', 'b'),
  'loop1': devNode('loop1', 'b'),
}, true);

const VAR: VFSNode = d('var', {
  log: d('log', {
    'syslog': f('syslog', 'Jan 01 00:00:00 systemd[1]: Starting system...\nJan 01 00:00:01 kernel[0]: Linux version 6.8.0-simulador\nJan 01 00:00:02 sshd[812]: Server listening on 0.0.0.0 port 22\n'),
    'auth.log': f('auth.log', 'Jan 01 00:05:00 sshd[456]: Accepted publickey for usuario\nJan 01 00:10:00 sudo[789]: usuario : TTY=pts/0 ; COMMAND=/bin/rm\n'),
    'dmesg': f('dmesg', '[    0.000000] Booting Linux\n[    0.001000] CPU: x86_64\n[    0.002000] Memory: 2048M\n'),
    'messages': f('messages', 'Jan 01 00:00:03 cron[200]: (root) CMD (run-parts /etc/cron.hourly)\nJan 01 00:15:00 cron[201]: (root) CMD (cd / && run-parts --report /etc/cron.daily)\nJan 01 01:00:00 systemd[1]: cron.service finished\n'),
    'kern.log': f('kern.log', '[    3.100000] EXT4-fs (sda1): mounted filesystem\n[    4.200000] audit: type=1400 audit(1704067200:1): apparmor="STATUS"\n'),
    'dpkg.log': f('dpkg.log', '2026-01-01 09:00:01 install bash:amd64 <none> 5.2.15-2\n2026-01-01 09:00:03 install coreutils:amd64 <none> 9.1-1\n2026-01-01 09:00:05 status installed bash:amd64 5.2.15-2\n'),
  }),
  tmp: d('tmp', {
    'archivo-var-tmp.txt': f('archivo-var-tmp.txt', 'archivo temporal persistente en /var/tmp\n'),
    'prueba-var.tmp': f('prueba-var.tmp', 'temporal de var\n'),
  }, true),
  cache: d('cache', {
    apt: d('apt', {
      'archives': d('archives', {
        'lock': f('lock', ''),
      }, true),
      'pkgcache.bin': f('pkgcache.bin', '[cache binaria simulada]\n'),
    }, true),
  }, true),
  spool: d('spool', {
    cron: d('cron', {
      crontabs: d('crontabs', {
        'usuario': f('usuario', '# Crontab del usuario\n30 18 * 5 3 ps\n*/30 * 20 * * ps\n40 8 1-5 * * ps\n45 18 */3 8,10,12 * ps\n'),
      }, true),
    }, true),
    mail: d('mail', {
      'usuario': f('usuario', 'From root@sopractica  Mon Jan  1 00:00:00 2026\nSubject: Bienvenida\n\nBienvenido al entorno de practica.\n'),
    }, true),
  }, true),
  lib: d('lib', {
    dpkg: d('dpkg', {
      'status': f('status', 'Package: bash\nStatus: install ok installed\nVersion: 5.2.15-2\n\nPackage: coreutils\nStatus: install ok installed\nVersion: 9.1-1\n'),
    }, true),
  }, true),
}, true);

// Par de hardlinks de ejemplo: mismo i-nodo (find -inum los encuentra a ambos)
const PRUEBA_TMP: VFSNode = f('prueba.txt', 'archivo de prueba en /tmp\nsegunda linea\ntercera linea\n');
const PRUEBA_TMP_HARDLINK: VFSNode = { ...PRUEBA_TMP, name: 'prueba-hardlink.txt' };

const TMP: VFSNode = d('tmp', {
  'prueba.txt': PRUEBA_TMP,
  'prueba-hardlink.txt': PRUEBA_TMP_HARDLINK,
  'temporal.log': f('temporal.log', '2026-01-01 10:00:00 proceso temporal iniciado\n2026-01-01 10:00:05 escribiendo archivo temporal\n'),
  'descarga-parcial.tmp': f('descarga-parcial.tmp', '[descarga parcial simulada]\n'),
  '.sesion.tmp': f('.sesion.tmp', 'archivo oculto temporal\n'),
  'sesiones': d('sesiones', {
    'sesion-ana.txt': f('sesion-ana.txt', 'sesion de ana\n'),
    'sesion-usuario.txt': f('sesion-usuario.txt', 'sesion de usuario\n'),
  }, true),
  'tuberia': specialNode('tuberia', 'p'),
  'socket': specialNode('socket', 's'),
}, true);
// /tmp real: drwxrwxrwt (root, sticky bit: solo el dueño borra sus archivos)
TMP.permissions = { owner: 'root', group: 'root', mode: 'rwxrwxrwt' };
const MNT: VFSNode = d('mnt', { usb: d('usb', {}), cdrom: d('cdrom', {}) }, true);
const MEDIA: VFSNode = d('media', {
  KINGSTON: d('KINGSTON', {
    'apuntes': f('apuntes', 'Contenido del archivo apuntes en el pendrive KINGSTON.\n'),
  }),
}, true);
const OPT: VFSNode = d('opt', {
  'aplicaciones': d('aplicaciones', {
    'README.md': f('README.md', '# Aplicaciones opcionales del sistema\n'),
  }, true),
  'servidor': d('servidor', {
    'app.sh': fPerm('app.sh', '#!/bin/bash\necho "Servidor de practica iniciado"\n', 'rwxr-xr-x'),
  }, true),
}, true);
OPT.children!['servidor']!.children!['app.sh']!.permissions = { owner: 'root', group: 'root', mode: 'rwxr-xr-x' };
const SYS: VFSNode = d('sys', {
  'kernel': d('kernel', {
    'hostname': f('hostname', 'sopractica\n'),
    'ostype': f('ostype', 'Linux\n'),
    'osrelease': f('osrelease', '6.1.0\n'),
  }, true),
  'devices': d('devices', {}, true),
}, true);

// 4 procesadores, coherentes con `dmesg` (CPU0..3, bogomips 6400).
const CPUINFO = Array.from({ length: 4 }, (_, i) =>
  `processor\t: ${i}\nvendor_id\t: AuthenticAMD\ncpu family\t: 25\nmodel name\t: AMD (simulado) Quad-Core Processor\ncpu MHz\t\t: 3200.000\ncache size\t: 1024 KB\nbogomips\t: 6400.00`,
).join('\n\n') + '\n';

// Valores de las primeras líneas = constantes de `free` (KB):
// MemTotal-MemFree-Buffers-Cached = MemUsed; Buffers+Cached = "buffers/cache".
const MEMINFO = [
  'MemTotal:       16328248 kB',
  'MemFree:         2195456 kB',
  'MemAvailable:    5271552 kB',
  'Buffers:          123456 kB',
  'Cached:          4883448 kB',
  'SwapCached:            0 kB',
  'Active:          6123456 kB',
  'Inactive:        3012432 kB',
  'Shmem:           1048576 kB',
  'Slab:             308452 kB',
  'SReclaimable:     198452 kB',
  'Sunreclaim:       110000 kB',
  'SwapTotal:       2097152 kB',
  'SwapFree:        1629696 kB',
  'Dirty:               128 kB',
  'Writeback:             0 kB',
  'VmallocTotal:   34359738367 kB',
  'HugePages_Total:       0',
  'Hugepagesize:       2048 kB',
].join('\n') + '\n';

function buildProc(bootMs: number): VFSNode {
  const upSecs = Math.max(0, (Date.now() - bootMs) / 1000);
  return d('proc', {
    'cpuinfo': f('cpuinfo', CPUINFO),
    'meminfo': f('meminfo', MEMINFO),
    'version': f('version', 'Linux version 6.8.0-simulador (gcc-13) #1 SMP PREEMPT_DYNAMIC\n'),
    // Segundos desde el boot de sesión, como anuncia `uptime` (idle ≈ 2× en 4 núcleos).
    'uptime': f('uptime', `${upSecs.toFixed(2)} ${(upSecs * 2).toFixed(2)}\n`),
    // Load average idéntico al de `uptime`/`w`: 0.15, 0.10, 0.05.
    'loadavg': f('loadavg', '0.15 0.10 0.05 1/123 4567\n'),
    'stat': f('stat', `cpu  1234567 89012 234567 89123456 12345 0 6789 0 0 0\ncpu0 308642 22253 58641 22280864 3086 0 1697 0 0 0\ncpu1 308642 22253 58641 22280864 3086 0 1697 0 0 0\ncpu2 308642 22253 58641 22280864 3086 0 1697 0 0 0\ncpu3 308642 22253 58641 22280864 3086 0 1697 0 0 0\nintr 3456789 12 34 56\nctxt 45678901\nbtime ${Math.floor(bootMs / 1000)}\nprocesses 2345\nprocs_running 1\nprocs_blocked 0\n`),
  }, true);
}

const ROOT_HOME: VFSNode = d('root', {
  '.bashrc': f('.bashrc', 'export PS1="root@\\h:\\w# "\n'),
  'notas-admin.txt': f('notas-admin.txt', 'Notas del administrador: revisar /var/log/auth.log\n'),
}, true);
ROOT_HOME.children!['.bashrc']!.permissions = { owner: 'root', group: 'root', mode: 'rw-r--r--' };
ROOT_HOME.children!['notas-admin.txt']!.permissions = { owner: 'root', group: 'root', mode: 'rw-r--r--' };

const USR: VFSNode = d('usr', {
  'share': d('share', {
    'doc': d('doc', {
      'sopractica': d('sopractica', {
        'README': f('README', 'Entorno de practica de Sistemas Operativos.\n'),
      }, true),
    }, true),
    'dict': d('dict', {
      'words': f('words', 'casa\nperro\ngato\nlinux\nsistema\nusuario\narchivo\ncarpeta\nproceso\nmemoria\n'),
    }, true),
  }, true),
  'local': d('local', {
    'bin': d('bin', {}, true),
    'share': d('share', {}, true),
  }, true),
  'lib': d('lib', {
    'libpractica.so': f('libpractica.so', '[biblioteca simulada]\n'),
  }, true),
}, true);

const BOOT: VFSNode = d('boot', {
  'config-6.1.0': f('config-6.1.0', 'CONFIG_EXT4_FS=y\nCONFIG_TMPFS=y\nCONFIG_SWAP=y\n'),
  'vmlinuz-6.1.0': f('vmlinuz-6.1.0', '[kernel simulado]\n'),
  'initrd.img-6.1.0': f('initrd.img-6.1.0', '[initrd simulado]\n'),
  'grub': d('grub', {
    'grub.cfg': f('grub.cfg', 'set default=0\nmenuentry "SO Practica" {\n  linux /vmlinuz-6.1.0 root=/dev/sda1 ro\n  initrd /initrd.img-6.1.0\n}\n'),
  }, true),
}, true);

const SRV: VFSNode = d('srv', {
  'www': d('www', {
    'index.html': f('index.html', '<!DOCTYPE html>\n<html><body><h1>Sopractica</h1></body></html>\n'),
  }, true),
}, true);

const RUN: VFSNode = d('run', {
  'sshd.pid': f('sshd.pid', '123\n'),
  'user': d('user', {}, true),
}, true);

let globalInode = 1000;

export function getNextInode(): number {
  return globalInode++;
}

export function resetInodeCounter(): void {
  globalInode = 1000;
}

export function setGlobalInode(value: number): void {
  globalInode = value;
}

function deepCloneNode(node: VFSNode, inodeMap: Map<number, number> = new Map()): VFSNode {
  // I-nodos compartidos en el template (hardlinks) quedan compartidos tras clonar.
  let inode: number;
  if (node.inode === 1) inode = 1;
  else if (inodeMap.has(node.inode)) inode = inodeMap.get(node.inode)!;
  else {
    inode = getNextInode();
    inodeMap.set(node.inode, inode);
  }
  const cloned: VFSNode = {
    ...node,
    permissions: { ...node.permissions },
    inode,
    attributes: node.attributes ? [...node.attributes] : undefined,
  };
  if (node.type === 'd' && node.children) {
    const clonedChildren: Record<string, VFSNode> = {};
    for (const [key, child] of Object.entries(node.children)) {
      clonedChildren[key] = deepCloneNode(child, inodeMap);
    }
    cloned.children = clonedChildren;
  }
  return cloned;
}

export function createVFS(bootMs: number = bootTimeMs()): VFS {
  inodeCounter = 2;
  globalInode = 1000;
  stampCounter = 1;

  return {
    '/': deepCloneNode({
      name: '/',
      type: 'd',
      permissions: defaultPerms('d', true),
      inode: 1,
      children: {
        'home': HOME,
        'etc': ETC,
        'bin': BIN,
        'dev': DEV,
        'var': VAR,
        'tmp': TMP,
        'mnt': MNT,
        'media': MEDIA,
        'opt': OPT,
        'sys': SYS,
        'proc': buildProc(bootMs),
        'root': ROOT_HOME,
        'usr': USR,
        'boot': BOOT,
        'srv': SRV,
        'run': RUN,
      },
    }),
  };
}
