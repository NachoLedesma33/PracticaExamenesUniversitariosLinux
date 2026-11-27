import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';

export const groups: CommandHandler = {
  name: 'groups',
  execute: (args) => {
    const store = useTerminalStore.getState();
    const username = args[0] ?? store.user;
    const passwdLine = (store.readFile('/etc/passwd') ?? '')
      .split('\n')
      .find(line => line.split(':')[0] === username);

    if (!passwdLine) {
      return { stdout: '', stderr: `groups: ${username}: no such user`, exitCode: 1 };
    }

    const gid = parseInt(passwdLine.split(':')[3], 10);
    const entries = (store.readFile('/etc/group') ?? '')
      .split('\n')
      .filter(Boolean)
      .map(line => {
        const parts = line.split(':');
        return {
          name: parts[0],
          gid: parseInt(parts[2], 10),
          members: (parts[3] ?? '').split(',').filter(Boolean),
        };
      });

    const primary = entries.find(entry => entry.gid === gid)
      ?? entries.find(entry => entry.members.includes(username));
    const names = primary ? [primary.name] : [String(gid)];

    for (const entry of entries) {
      if (entry.members.includes(username) && !names.includes(entry.name)) {
        names.push(entry.name);
      }
    }

    return { stdout: `${username} : ${names.join(' ')}\n`, stderr: '', exitCode: 0 };
  },
};
