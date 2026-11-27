import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';

export const id: CommandHandler = {
  name: 'id',
  execute: (args) => {
    const store = useTerminalStore.getState();
    const username = args[0] ?? store.user;
    const passwdLine = (store.readFile('/etc/passwd') ?? '')
      .split('\n')
      .find(line => line.split(':')[0] === username);

    if (!passwdLine) {
      return { stdout: '', stderr: `id: ${username}: no such user`, exitCode: 1 };
    }

    const [, , uidRaw, gidRaw] = passwdLine.split(':');
    const uid = parseInt(uidRaw, 10);
    const gid = parseInt(gidRaw, 10);
    const groups = (store.readFile('/etc/group') ?? '')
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

    const primary = groups.find(group => group.gid === gid)
      ?? groups.find(group => group.members.includes(username));
    const primaryName = primary?.name ?? String(gid);
    const groupParts = new Set<string>([`${gid}(${primaryName})`]);

    for (const group of groups) {
      if (group.name !== primaryName && group.members.includes(username) && Number.isFinite(group.gid)) {
        groupParts.add(`${group.gid}(${group.name})`);
      }
    }

    return {
      stdout: `uid=${uid}(${username}) gid=${gid}(${primaryName}) groups=${[...groupParts].join(',')}\n`,
      stderr: '',
      exitCode: 0,
    };
  },
};
