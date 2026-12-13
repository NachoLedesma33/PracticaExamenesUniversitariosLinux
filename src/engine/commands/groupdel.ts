import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';

export const groupdel: CommandHandler = {
  name: 'groupdel',
  execute: (args) => {
    const store = useTerminalStore.getState() as any;
    const name = args[0];
    if (!name) return { stdout: '', stderr: 'groupdel: faltan operandos', exitCode: 1 };
    const groupNode = store.getNode('/etc/group');
    if (!groupNode) return { stdout: '', stderr: 'groupdel: no se puede acceder a /etc/group', exitCode: 1 };
    const lines = (groupNode.content ?? '').split('\n');
    const target = lines.find((l: string) => l.split(':')[0] === name);
    if (!target) return { stdout: '', stderr: `groupdel: el grupo '${name}' no existe`, exitCode: 1 };
    const gid = target.split(':')[2];
    const passwd = store.readFile('/etc/passwd') ?? '';
    if (passwd.split('\n').some((l: string) => l.split(':')[3] === gid)) {
      return { stdout: '', stderr: `groupdel: no se puede eliminar el grupo primario de un usuario '${name}'`, exitCode: 1 };
    }
    const content = lines.filter((l: string) => l.split(':')[0] !== name).join('\n');
    store.setNode('/etc/group', { ...groupNode, content });
    return { stdout: '', stderr: '', exitCode: 0 };
  },
};
