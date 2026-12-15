import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import type { StoreType } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';
import { canRead } from '../access';
import { pathErrorKind, PATH_ERROR_MESSAGES } from '../path-error';

function fileKB(len: number): number {
  return Math.max(1, Math.ceil(len / 1024));
}

function sizeKB(store: StoreType, absPath: string): number {
  const node = store.getNode(absPath);
  if (!node) return 0;
  if (node.type === 'd') {
    let total = 0;
    for (const e of store.listDir(absPath) ?? []) {
      total += sizeKB(store, absPath === '/' ? `/${e}` : `${absPath}/${e}`);
    }
    return total;
  }
  if (node.type === 'l') return fileKB(node.linkTarget?.length ?? 0);
  return fileKB(node.content?.length ?? 0);
}

function fmtHuman(kb: number): string {
  if (kb >= 1024) return `${(kb / 1024).toFixed(1).replace(/\.0$/, '')}M`;
  return `${kb}K`;
}

export const du: CommandHandler = {
  name: 'du',
  execute: (args, flags) => {
    const store = useTerminalStore.getState();
    const human = flags.includes('-h') || flags.includes('--human-readable');
    const summary = flags.includes('-s') || flags.includes('--summarize');
    const bytes = flags.includes('-b') || flags.includes('--bytes');
    const kilo = flags.includes('-k');
    const mega = flags.includes('-m');
    void kilo;
    const maxDepthFlag = flags.find((f) => f.startsWith('--max-depth='));
    let maxDepth: number | undefined = maxDepthFlag ? parseInt(maxDepthFlag.split('=')[1], 10) : undefined;
    if (flags.includes('--max-depth') && args.length > 1 && /^\d+$/.test(args[0])) {
      maxDepth = parseInt(args[0], 10);
    }

    const targets = args.filter((a) => !/^\d+$/.test(a) || maxDepth === undefined ? true : a !== String(maxDepth));
    const list = (targets.length > 0 ? targets : ['.']).filter((a) => !(/^\d+$/.test(a) && flags.includes('--max-depth')));

    const fmt = (kb: number): string => {
      if (bytes) return String(kb * 1024);
      if (mega) return String(Math.round(kb / 1024));
      if (human) return fmtHuman(kb);
      return String(kb);
    };

    const hasUnreadableDir = (absPath: string): boolean => {
      const n = store.getNodeResolved(absPath);
      if (!n || n.type !== 'd') return false;
      if (!canRead(n.permissions)) return true;
      for (const e of store.listDir(absPath) ?? []) {
        if (hasUnreadableDir(absPath === '/' ? `/${e}` : `${absPath}/${e}`)) return true;
      }
      return false;
    };

    const lines: string[] = [];
    // Tamaños alineados a derecha con el ancho del mayor (se conserva el \t).
    const render = (): string => {
      const w = Math.max(1, ...lines.map((l) => l.split('\t')[0].length));
      return lines.map((l) => {
        const [size, ...rest] = l.split('\t');
        return `${size.padStart(w)}\t${rest.join('\t')}`;
      }).join('\n') + (lines.length ? '\n' : '');
    };
    for (const target of list) {
      const resolved = resolvePath(store.cwd, target);
      const node = store.getNode(resolved);
      if (!node) {
        const kind = pathErrorKind(store, resolved, target) ?? 'ENOENT';
        return { stdout: render(), stderr: `du: ${target}: ${PATH_ERROR_MESSAGES[kind]}`, exitCode: 1 };
      }
      // F7: un directorio sin lectura no se puede recorrer -> error, no un 0 silencioso.
      if (node.type === 'd' && hasUnreadableDir(resolved)) {
        return { stdout: render(), stderr: `du: ${target}: Permission denied`, exitCode: 1 };
      }

      if (summary || node.type !== 'd') {
        lines.push(`${fmt(sizeKB(store, resolved))}\t${target}`);
        continue;
      }

      const collect = (dir: string, label: string, depth: number): void => {
        for (const e of store.listDir(dir) ?? []) {
          const childAbs = dir === '/' ? `/${e}` : `${dir}/${e}`;
          const child = store.getNode(childAbs);
          if (!child) continue;
          const childLabel = label === '/' ? `/${e}` : `${label}/${e}`;
          if (child.type === 'd') {
            if (maxDepth === undefined || depth + 1 <= maxDepth) {
              collect(childAbs, childLabel, depth + 1);
              if (maxDepth === undefined || depth + 1 <= maxDepth) {
                lines.push(`${fmt(sizeKB(store, childAbs))}\t${childLabel}`);
              }
            }
          }
        }
      };
      collect(resolved, target, 0);
      lines.push(`${fmt(sizeKB(store, resolved))}\t${target}`);
    }

    return { stdout: render(), stderr: '', exitCode: 0 };
  },
};
