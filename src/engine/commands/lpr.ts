import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import type { PrintJob } from '../../store/slices/sessionSlice';
import { resolvePath } from '../../utils';
import { canRead } from '../access';
import { pathErrorKind, PATH_ERROR_MESSAGES } from '../path-error';

function nextId(queue: PrintJob[]): number {
  return queue.length > 0 ? Math.max(...queue.map((j) => j.id)) + 1 : 1;
}

export const lpr: CommandHandler = {
  name: 'lpr',
  execute: (args, flags, stdin) => {
    const store = useTerminalStore.getState();
    let printer = 'lp';
    const rest = [...args];
    if (flags.includes('-P')) {
      if (rest.length > 1) printer = rest.shift()!;
      else if (rest.length === 1 && stdin !== undefined) printer = rest.shift()!;
    }
    const file = rest[0] ?? (stdin !== undefined ? '(stdin)' : '');
    if (!file) return { stdout: '', stderr: 'lpr: falta un archivo', exitCode: 1 };
    // F7: cada archivo a imprimir se valida antes de encolar el trabajo,
    // aunque venga por pipeline (el stdin solo se usa si no hay archivos).
    if (rest.length > 0) {
      for (const f of rest) {
        const resolvedF = resolvePath(store.cwd, f);
        const node = store.getNodeResolved(resolvedF);
        if (!node) {
          const kind = pathErrorKind(store, resolvedF, f) ?? 'ENOENT';
          return { stdout: '', stderr: `lpr: ${f}: ${PATH_ERROR_MESSAGES[kind]}`, exitCode: 1 };
        }
        if (node.type === 'd') return { stdout: '', stderr: `lpr: ${f}: Es un directorio`, exitCode: 1 };
        if (node.type === '-' && !canRead(node.permissions)) {
          return { stdout: '', stderr: `lpr: ${f}: Permission denied`, exitCode: 1 };
        }
      }
    }
    const queue = [...(store.printQueue ?? [])];
    const id = nextId(queue);
    queue.push({ id, printer, file, user: store.user || 'usuario', submittedAt: Date.now() });
    store.updateSession?.({ printQueue: queue });
    return { stdout: '', stderr: '', exitCode: 0 };
  },
};

export const lpq: CommandHandler = {
  name: 'lpq',
  execute: (args, flags) => {
    void args; void flags;
    const store = useTerminalStore.getState();
    const queue = store.printQueue ?? [];
    if (queue.length === 0) {
      return { stdout: 'lpq: no hay trabajos en la cola\n', stderr: '', exitCode: 0 };
    }
    const idW = Math.max(1, ...queue.map((j) => String(j.id).length));
    const printerW = Math.max(1, ...queue.map((j) => j.printer.length));
    const userW = Math.max(1, ...queue.map((j) => j.user.length));
    const lines = queue.map((j) => `${String(j.id).padStart(idW)} ${j.printer.padEnd(printerW)} ${j.user.padEnd(userW)} ${j.file}`);
    return { stdout: lines.join('\n') + '\n', stderr: '', exitCode: 0 };
  },
};

export const lprm: CommandHandler = {
  name: 'lprm',
  execute: (args) => {
    const store = useTerminalStore.getState();
    const queue = [...(store.printQueue ?? [])];
    if (args.length === 0) return { stdout: '', stderr: 'lprm: falta el id del trabajo', exitCode: 1 };
    if (args[0] === '-') {
      store.updateSession?.({ printQueue: [] });
      return { stdout: '', stderr: '', exitCode: 0 };
    }
    const id = parseInt(args[0], 10);
    const idx = queue.findIndex((j) => j.id === id);
    if (idx < 0) return { stdout: '', stderr: `lprm: trabajo ${args[0]} inexistente`, exitCode: 1 };
    queue.splice(idx, 1);
    store.updateSession?.({ printQueue: queue });
    return { stdout: '', stderr: '', exitCode: 0 };
  },
};

export const lpc: CommandHandler = {
  name: 'lpc',
  execute: (args) => {
    const store = useTerminalStore.getState();
    const queue = store.printQueue ?? [];
    const action = (args[0] ?? 'status').toLowerCase();
    const printer = args[1] ?? 'lp';
    if (action === 'status') {
      const jobs = queue.filter((j) => j.printer === printer);
      const state = jobs.length > 0 ? 'imprimiendo' : 'en espera / listo';
      return {
        stdout: `${printer}:\n\tprocesando trabajos: ${jobs.length}\n\testado: ${state}\n`,
        stderr: '', exitCode: 0,
      };
    }
    if (['up', 'down', 'enable', 'disable', 'restart', 'reload'].includes(action)) {
      return { stdout: `${printer}: ${action} ejecutado\n`, stderr: '', exitCode: 0 };
    }
    return { stdout: '', stderr: `lpc: acción desconocida '${args[0] ?? ''}'`, exitCode: 1 };
  },
};
