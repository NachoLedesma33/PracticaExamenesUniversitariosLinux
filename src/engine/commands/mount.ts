import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';

export const mount: CommandHandler = {
  name: 'mount',
  execute: (args, flags) => {
    const store = useTerminalStore.getState() as any;
    let mounts: any[] = [...(store.mounts ?? [])];

    const tIdx = flags.indexOf('-t');
    const typeFilter = tIdx >= 0 ? args[0] : undefined;
    const oIdx = flags.indexOf('-o');
    const options = oIdx >= 0 ? args.find((_a, idx) => idx === (typeFilter ? 1 : 0)) : undefined;

    const positional = args.filter((a) => {
      if (typeFilter && a === typeFilter) return false;
      if (options && a === options) return false;
      return true;
    });

    if (flags.includes('-a')) {
      return { stdout: '', stderr: '', exitCode: 0 };
    }

    if (options && options.includes('remount')) {
      const target = positional[0];
      const entry = mounts.find((m) => m.target === target || m.source === target);
      if (!entry) return { stdout: '', stderr: `mount: ${target ?? ''}: no está montado`, exitCode: 1 };
      const opts = options.split(',').filter((o) => o !== 'remount');
      for (const o of opts) {
        if (o === 'ro') entry.options = entry.options.replace(/\brw\b/g, 'ro');
        else if (o === 'rw') entry.options = entry.options.replace(/\bro\b/g, 'rw');
        else if (!entry.options.split(',').includes(o)) entry.options += ',' + o;
      }
      store.updateSession?.({ mounts });
      return { stdout: '', stderr: '', exitCode: 0 };
    }

    if (positional.length >= 2) {
      const [source, target] = positional;
      const type = typeFilter ?? (source === 'tmpfs' ? 'tmpfs' : 'ext4');
      const opts = options ?? 'rw';
      const resolvedTarget = resolvePath(store.cwd, target);
      const existing = mounts.find((m) => m.target === resolvedTarget);
      if (existing) { existing.source = source; existing.type = type; existing.options = opts; }
      else mounts.push({ source, target: resolvedTarget, type, options: opts });
      store.updateSession?.({ mounts });
      return { stdout: '', stderr: '', exitCode: 0 };
    }

    if (positional.length === 1) {
      // mount /dev/sdc1 -> single-arg form: mount at conventional place handled as listing filter
      const only = mounts.filter((m) => m.source === positional[0] || m.target === resolvePath(store.cwd, positional[0]));
      const lines = (only.length ? only : mounts).map((m) => `${m.source} on ${m.target} type ${m.type} (${m.options})`);
      return { stdout: lines.join('\n') + '\n', stderr: '', exitCode: 0 };
    }

    let list = mounts;
    if (typeFilter) list = list.filter((m) => m.type === typeFilter);
    const lines = list.map((m) => `${m.source} on ${m.target} type ${m.type} (${m.options})`);
    return { stdout: lines.join('\n') + (lines.length ? '\n' : ''), stderr: '', exitCode: 0 };
  },
};
