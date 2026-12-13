import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';

export const newgrp: CommandHandler = {
  name: 'newgrp',
  execute: (args) => {
    const store = useTerminalStore.getState() as any;
    const group = args[0];
    if (!group) return { stdout: '', stderr: 'newgrp: falta el grupo', exitCode: 1 };
    const groupContent: string = store.readFile('/etc/group') ?? '';
    const line = groupContent.split('\n').find((l: string) => l.split(':')[0] === group);
    if (!line) return { stdout: '', stderr: `newgrp: el grupo '${group}' no existe`, exitCode: 1 };
    const gid = line.split(':')[2];
    const passwd = store.readFile('/etc/passwd') ?? '';
    const userLine = passwd.split('\n').find((l: string) => l.split(':')[0] === store.user);
    const members = (line.split(':')[3] ?? '').split(',').filter(Boolean);
    const isPrimary = userLine?.split(':')[3] === gid;
    if (!isPrimary && !members.includes(store.user)) {
      return { stdout: '', stderr: `newgrp: el usuario no pertenece al grupo '${group}'`, exitCode: 1 };
    }
    store.updateSession?.({ effectiveGroup: group });
    return { stdout: '', stderr: '', exitCode: 0 };
  },
};
