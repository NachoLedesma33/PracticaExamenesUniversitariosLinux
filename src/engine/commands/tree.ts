import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';
import { canRead } from '../access';
import { pathErrorKind, PATH_ERROR_MESSAGES } from '../path-error';

export const treeCmd: CommandHandler = {
  name: 'tree',
  execute: (args, flags) => {
    const store = useTerminalStore.getState();
    const showAll = flags.includes('-a') || flags.includes('--all');
    const dirsOnly = flags.includes('-d');

    // -L<n> pegado o -L <n> como argumento siguiente.
    const rest = [...args];
    let maxDepth: number | undefined;
    const attached = flags.find((f) => /^-L\d+$/.test(f));
    if (attached) {
      maxDepth = Number(attached.slice(2));
    } else if (flags.includes('-L')) {
      const n = Number(rest[0]);
      if (rest.length > 0 && Number.isInteger(n)) {
        maxDepth = n;
        rest.shift();
      }
    }

    const targets = rest.length > 0 ? rest : ['.'];
    let dirCount = 0;
    let fileCount = 0;
    const out: string[] = [];
    const errs: string[] = [];

    const renderChildren = (dirPath: string, prefix: string, depth: number): void => {
      const entries = store.listDir(dirPath) ?? [];
      const visible = entries
        .filter((e) => showAll || !e.startsWith('.'))
        .sort((a, b) => a.localeCompare(b));
      visible.forEach((name, idx) => {
        const childPath = `${dirPath}/${name}`;
        const child = store.getNode(childPath);
        const isDir = child?.type === 'd';
        if (dirsOnly && !isDir) return;
        if (isDir) dirCount++;
        else fileCount++;
        const last = idx === visible.length - 1;
        out.push(`${prefix}${last ? '└── ' : '├── '}${name}`);
        const descend = isDir && canRead(child!.permissions) && (maxDepth === undefined || depth < maxDepth);
        if (descend) {
          renderChildren(childPath, prefix + (last ? '    ' : '│   '), depth + 1);
        }
      });
    };

    for (const arg of targets) {
      const resolved = arg === '.' ? store.cwd : resolvePath(store.cwd, arg);
      const node = store.getNode(resolved);
      if (!node) {
        const kind = pathErrorKind(store, resolved, arg) ?? 'ENOENT';
        errs.push(`tree: ${arg}: ${PATH_ERROR_MESSAGES[kind]}`);
        continue;
      }
      out.push(arg);
      if (node.type === 'd') {
        if (canRead(node.permissions) && (maxDepth === undefined || maxDepth > 0)) {
          renderChildren(resolved, '', 1);
        }
      } else {
        fileCount++;
      }
    }

    const dirWord = dirCount === 1 ? 'directorio' : 'directorios';
    const fileWord = fileCount === 1 ? 'archivo' : 'archivos';
    if (out.length > 0) out.push('', `${dirCount} ${dirWord}, ${fileCount} ${fileWord}`);

    return {
      stdout: out.join('\n') + (out.length ? '\n' : ''),
      stderr: errs.join('\n'),
      exitCode: errs.length > 0 ? 1 : 0,
    };
  },
};
