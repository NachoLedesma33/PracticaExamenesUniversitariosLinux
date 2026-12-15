import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';

const PATH_DIRS = ['/usr/local/bin', '/usr/bin', '/bin', '/usr/sbin', '/sbin'];

/** `which cmd...`: ruta del ejecutable según PATH; los faltantes van a stderr. */
export const which: CommandHandler = {
  name: 'which',
  execute: (args) => {
    if (args.length === 0) return { stdout: '', stderr: 'which: falta el comando a buscar', exitCode: 1 };
    const store = useTerminalStore.getState();
    const out: string[] = [];
    const errors: string[] = [];
    for (const cmd of args) {
      const found = cmd.includes('/')
        ? (store.getNode(cmd.startsWith('/') ? cmd : `${store.cwd}/${cmd}`) ? cmd : null)
        : PATH_DIRS.map((d) => `${d}/${cmd}`).find((p) => store.getNode(p)) ?? null;
      if (found) out.push(found);
      else errors.push(`${cmd} no encontrado`);
    }
    return {
      stdout: out.length ? out.join('\n') + '\n' : '',
      stderr: errors.join('\n'),
      exitCode: errors.length > 0 ? 1 : 0,
    };
  },
};
