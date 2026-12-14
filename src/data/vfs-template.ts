import type { VFS, VFSNode } from '../types';
import { defaultPerms } from '../utils';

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
    '.bashrc': f('.bashrc', 'export PS1="\\u@\\h:\\w$ "\nalias ll="ls -la"\n'),
    'practica.txt': f('practica.txt', 'Contenido de práctica para comandos.'),
    'datos.csv': f('datos.csv', 'nombre,edad,ciudad\nJuan,30,Buenos Aires\nMaria,25,Cordoba\nPedro,35,Rosario\n'),
    'datos.txt': f('datos.txt', 'linea 1: hola\nlinea 2: mundo\nlinea 3: test\nlinea 4: ejemplo\n'),
    'enlace_datos': { name: 'enlace_datos', type: 'l', permissions: defaultPerms('l'), inode: nextInode(), linkTarget: '/home/usuario/datos.txt', ...stamp() },
  }),
});

const ETC: VFSNode = d('etc', {
  'passwd': f('passwd', 'root:x:0:0:root:/root:/bin/bash\nusuario:x:1000:1000:Usuario,,,:/home/usuario:/bin/bash\n'),
  'shadow': f('shadow', 'root:$6$xyz:19700:0:99999:7:::\nusuario:$6$abc:19700:0:99999:7:::\n'),
  'hostname': f('hostname', 'sopractica\n'),
  'os-release': f('os-release', 'NAME="SO-practica"\nVERSION="1.0"\nID=sopractica\n'),
  'group': f('group', 'root:x:0:\nusuarios:x:100:usuario\nalumnos10:x:210:\nalu20:x:340:\ncurso:x:500:\n'),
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
}, true);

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
    'syslog': f('syslog', 'Jan 01 00:00:00 systemd[1]: Starting system...\nJan 01 00:00:01 kernel[0]: Linux version 6.1.0\nJan 01 00:00:02 sshd[123]: Server listening on 0.0.0.0 port 22\n'),
    'auth.log': f('auth.log', 'Jan 01 00:05:00 sshd[456]: Accepted publickey for usuario\nJan 01 00:10:00 sudo[789]: usuario : TTY=pts/0 ; COMMAND=/bin/rm\n'),
    'dmesg': f('dmesg', '[    0.000000] Booting Linux\n[    0.001000] CPU: x86_64\n[    0.002000] Memory: 2048M\n'),
  }),
  tmp: d('tmp', {}),
}, true);

const TMP: VFSNode = d('tmp', {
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
const OPT: VFSNode = d('opt', {}, true);
const SYS: VFSNode = d('sys', {}, true);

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

function deepCloneNode(node: VFSNode): VFSNode {
  const cloned: VFSNode = {
    ...node,
    permissions: { ...node.permissions },
    inode: node.inode === 1 ? 1 : getNextInode(),
    attributes: node.attributes ? [...node.attributes] : undefined,
  };
  if (node.type === 'd' && node.children) {
    const clonedChildren: Record<string, VFSNode> = {};
    for (const [key, child] of Object.entries(node.children)) {
      clonedChildren[key] = deepCloneNode(child);
    }
    cloned.children = clonedChildren;
  }
  return cloned;
}

export function createVFS(): VFS {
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
      },
    }),
  };
}
