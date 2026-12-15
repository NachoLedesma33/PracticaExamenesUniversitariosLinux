import type { CommandHandler } from '../../types';
import { currentProcesses, type ProcRow } from '../process-table';

export const pstreeCmd: CommandHandler = {
  name: 'pstree',
  execute: (args) => {
    const procs = currentProcesses();
    const byPid = new Map<number, ProcRow>();
    const childrenOf = new Map<number, ProcRow[]>();
    for (const p of procs) {
      byPid.set(p.pid, p);
      const list = childrenOf.get(p.ppid) ?? [];
      list.push(p);
      childrenOf.set(p.ppid, list);
    }
    for (const list of childrenOf.values()) list.sort((a, b) => a.pid - b.pid);

    const label = (p: ProcRow) => `${p.cmd}(${p.pid})`;
    const lines: string[] = [];
    const seen = new Set<number>();

    // ownPrefix ya trae el conector de este nodo; childPrefix es la guía
    // vertical que reciben los hijos.
    const walk = (p: ProcRow, ownPrefix: string, childPrefix: string): void => {
      if (seen.has(p.pid)) return;
      seen.add(p.pid);
      lines.push(ownPrefix + label(p));
      const kids = childrenOf.get(p.pid) ?? [];
      kids.forEach((kid, idx) => {
        const last = idx === kids.length - 1;
        walk(kid, childPrefix + (last ? '└── ' : '├── '), childPrefix + (last ? '    ' : '│   '));
      });
    };

    if (args.length > 0) {
      const pid = Number(args[0]);
      const root = Number.isInteger(pid) ? byPid.get(pid) : undefined;
      if (!root) {
        return { stdout: '', stderr: `pstree: proceso no encontrado: ${args[0]}`, exitCode: 1 };
      }
      walk(root, '', '');
      return { stdout: lines.join('\n') + '\n', stderr: '', exitCode: 0 };
    }

    const roots = procs
      .filter((p) => p.ppid === 0 || !byPid.has(p.ppid))
      .sort((a, b) => a.pid - b.pid);
    for (const root of roots) walk(root, '', '');

    return { stdout: lines.join('\n') + (lines.length ? '\n' : ''), stderr: '', exitCode: 0 };
  },
};
