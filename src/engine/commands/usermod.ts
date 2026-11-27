import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';

export const usermod: CommandHandler = {
  name: 'usermod',
  execute: (args, flags = []) => {
    if (args.length === 0) {
      return { stdout: '', stderr: 'usermod: faltan operandos', exitCode: 1 };
    }

    const store = useTerminalStore.getState();
    const passwdNode = store.getNode('/etc/passwd');
    const shadowNode = store.getNode('/etc/shadow');
    const groupNode = store.getNode('/etc/group');
    if (!passwdNode || !shadowNode || !groupNode) {
      return { stdout: '', stderr: 'usermod: no se puede acceder a /etc/passwd', exitCode: 1 };
    }

    const operands = [...args];
    const groupLines = (groupNode.content ?? '').split('\n');
    const groupLine = (name: string) => groupLines.find(line => line.split(':')[0] === name);
    let primaryGroup: string | undefined;
    let newLogin: string | undefined;
    let newHome: string | undefined;
    const createHome = flags.includes('-m') || flags.includes('--create-home');
    const appendGroups: string[] = [];

    for (const flag of flags) {
      if (flag.startsWith('-aG=')) appendGroups.push(...flag.slice(4).split(',').filter(Boolean));
      else if (flag.startsWith('--append-groups=')) appendGroups.push(...flag.slice(16).split(',').filter(Boolean));
      else if (flag.startsWith('-g=')) primaryGroup = flag.slice(3);
      else if (flag.startsWith('--gid=')) primaryGroup = flag.slice(6);
      else if (flag.startsWith('-l=')) newLogin = flag.slice(3);
      else if (flag.startsWith('--login=')) newLogin = flag.slice(8);
      else if (flag.startsWith('-d=')) newHome = flag.slice(3);
      else if (flag.startsWith('--home=')) newHome = flag.slice(7);
      else if (flag === '-a' || flag === '--append') continue;
      else if (flag === '-G' || flag === '--groups') {
        const value = operands.shift();
        if (value) appendGroups.push(...value.split(',').filter(Boolean));
      } else if (flag === '-g' || flag === '--gid') primaryGroup = operands.shift();
      else if (flag === '-l' || flag === '--login') newLogin = operands.shift();
      else if (flag === '-d' || flag === '--home') newHome = operands.shift();
    }

    const username = operands.shift();
    if (!username) {
      return { stdout: '', stderr: 'usermod: faltan operandos', exitCode: 1 };
    }

    const userExists = (passwdNode.content ?? '').split('\n')
      .some(line => line.split(':')[0] === username);
    if (!userExists) {
      return { stdout: '', stderr: `usermod: el usuario '${username}' no existe`, exitCode: 1 };
    }

    if (newLogin && (passwdNode.content ?? '').split('\n')
      .some(line => line.split(':')[0] === newLogin)) {
      return { stdout: '', stderr: `usermod: el usuario '${newLogin}' ya existe`, exitCode: 1 };
    }

    let gid: number | undefined;
    if (primaryGroup) {
      const line = groupLine(primaryGroup);
      if (!line) {
        return { stdout: '', stderr: `usermod: el grupo '${primaryGroup}' no existe`, exitCode: 1 };
      }
      gid = parseInt(line.split(':')[2], 10);
    }

    for (const group of appendGroups) {
      if (!groupLine(group)) {
        return { stdout: '', stderr: `usermod: el grupo '${group}' no existe`, exitCode: 1 };
      }
    }

    const finalName = newLogin ?? username;
    const rewrite = (path: string, node: NonNullable<typeof passwdNode>, transform: (lines: string[]) => string[]) => {
      store.setNode(path, { ...node, content: transform((node.content ?? '').split('\n')).join('\n') });
    };

    rewrite('/etc/passwd', passwdNode, lines => lines.map(line => {
      const parts = line.split(':');
      if (parts[0] !== username) return line;
      if (newLogin) parts[0] = newLogin;
      if (gid !== undefined) parts[3] = String(gid);
      if (newHome) parts[5] = newHome;
      return parts.join(':');
    }));

    rewrite('/etc/shadow', shadowNode, lines => lines.map(line => {
      const parts = line.split(':');
      if (parts[0] === username && newLogin) parts[0] = newLogin;
      return parts.join(':');
    }));

    rewrite('/etc/group', groupNode, lines => lines.map(line => {
      const parts = line.split(':');
      if (parts.length < 4) return line;
      const members = (parts[3] ?? '').split(',').filter(Boolean)
        .map(member => member === username && newLogin ? newLogin : member);
      if (appendGroups.includes(parts[0]) && !members.includes(finalName)) members.push(finalName);
      return `${parts.slice(0, 3).join(':')}:${members.join(',')}`;
    }));

    if (createHome && newHome) store.createDir(newHome);

    return { stdout: '', stderr: '', exitCode: 0 };
  },
};
