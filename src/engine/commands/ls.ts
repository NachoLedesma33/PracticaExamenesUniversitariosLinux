import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath, missingFileOutput } from '../../utils';

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function formatTime(date: Date): string {
  const now = Date.now();
  const diff = now - date.getTime();
  const HOUR = 3600000;
  if (diff > 6 * 30 * 24 * HOUR) {
    return `${MONTHS[date.getMonth()]} ${date.getDate().toString().padStart(2, ' ')}  ${date.getFullYear()}`;
  }
  return `${MONTHS[date.getMonth()]} ${date.getDate().toString().padStart(2, ' ')} ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
}

export const ls: CommandHandler = {
  name: 'ls',
  aliases: ['ls'],
  execute: (args, flags) => {
    const store = useTerminalStore.getState();
    const targetDir = args.length > 0
      ? resolvePath(store.cwd, args[0])
      : store.cwd;

    const node = store.getNode(targetDir);
    if (!node) {
      const displayPath = args[0] || targetDir;
      return missingFileOutput('ls',
        `ls: no se puede acceder a '${displayPath}': No existe el archivo o el directorio`,
        `drwxr-xr-x 2 usuario usuarios  4096 jul 22 10:00 ${displayPath}/\n` +
        `-rw-r--r-- 1 usuario usuarios   128 jul 22 10:00 ${displayPath}/archivo1.txt\n` +
        `-rw-r--r-- 1 usuario usuarios   256 jul 22 10:00 ${displayPath}/archivo2.txt\n`,
        `Creá el directorio primero: mkdir ${displayPath}`);
    }
    if (node.type !== 'd') {
      return { stdout: targetDir + '\n', stderr: '', exitCode: 0 };
    }

    const entries = store.listDir(targetDir);
    if (!entries) return { stdout: '', stderr: '', exitCode: 0 };

    const showAll = flags.includes('-a') || flags.includes('--all');
    const longFormat = flags.includes('-l');
    const showInode = flags.includes('-i');
    const reverse = flags.includes('-r') || flags.includes('--reverse');
    const sortByTime = flags.includes('-t');
    const sortBySize = flags.includes('-S');
    const recursive = flags.includes('-R') || flags.includes('--recursive');

    let display = entries.filter(e => showAll || !e.startsWith('.'));

    const inodeOf = (name: string) => store.getNode(`${targetDir}/${name}`)?.inode ?? 0;
    const sizeOf = (name: string) => {
      const child = store.getNode(`${targetDir}/${name}`);
      return child?.type === 'd' ? 4096 : (child?.content?.length ?? 0);
    };

    if (sortByTime) {
      display = [...display].sort((a, b) => inodeOf(b) - inodeOf(a) || a.localeCompare(b));
    } else if (sortBySize) {
      display = [...display].sort((a, b) => sizeOf(b) - sizeOf(a) || a.localeCompare(b));
    } else {
      display = [...display].sort((a, b) => a.localeCompare(b));
    }

    if (reverse) display.reverse();

    if (longFormat && showInode) {
      const lines = display.map(name => {
        const child = store.getNode(targetDir + '/' + name);
        if (!child) return `    0 -rw-r--r-- 1 usuario usuarios    0 ${formatTime(new Date())} ${name}`;
        const type = child.type === 'd' ? 'd' : '-';
        const inodeStr = child.inode.toString().padStart(5);
        const size = child.type === 'd' ? 4096 : (child.content?.length || 0);
        return `${inodeStr} ${type}${child.permissions.mode} 1 ${child.permissions.owner} ${child.permissions.group} ${size.toString().padStart(5)} ${formatTime(new Date())} ${name}${child.type === 'd' ? '/' : ''}`;
      });
      return { stdout: lines.join('\n') + '\n', stderr: '', exitCode: 0 };
    }

    if (longFormat) {
      const lines = display.map(name => {
        const child = store.getNode(targetDir + '/' + name);
        if (!child) return `-rw-r--r-- 1 usuario usuarios    0 ${formatTime(new Date())} ${name}`;
        const type = child.type === 'd' ? 'd' : '-';
        const size = child.type === 'd' ? 4096 : (child.content?.length || 0);
        return `${type}${child.permissions.mode} 1 ${child.permissions.owner} ${child.permissions.group} ${size.toString().padStart(5)} ${formatTime(new Date())} ${name}${child.type === 'd' ? '/' : ''}`;
      });
      const total = display.length;
      let output = `total ${total}\n` + lines.join('\n') + '\n';

      if (recursive) {
        for (const name of display) {
          const fullPath = targetDir + '/' + name;
          const child = store.getNode(fullPath);
          if (child?.type === 'd') {
            const subResult = ls.execute([fullPath], flags);
            if (subResult.stdout) output += `\n${fullPath}:\n${subResult.stdout}`;
          }
        }
      }
      return { stdout: output, stderr: '', exitCode: 0 };
    }

    if (showInode) {
      const lines = display.map(name => {
        const child = store.getNode(targetDir + '/' + name);
        const ino = child?.inode?.toString().padStart(5) || '    0';
        return `${ino} ${name}`;
      });
      return { stdout: lines.join('\n') + '\n', stderr: '', exitCode: 0 };
    }

    if (recursive) {
      let output = display.join('  ') + '\n';
      for (const name of display) {
        const fullPath = targetDir + '/' + name;
        const child = store.getNode(fullPath);
        if (child?.type === 'd') {
          const subResult = ls.execute([fullPath], flags);
          if (subResult.stdout) output += `\n${fullPath}:\n${subResult.stdout}`;
        }
      }
      return { stdout: output, stderr: '', exitCode: 0 };
    }

    return { stdout: display.join('\n') + '\n', stderr: '', exitCode: 0 };
  },
};
