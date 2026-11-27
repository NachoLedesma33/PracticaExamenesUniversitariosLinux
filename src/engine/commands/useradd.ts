import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';

export const useradd: CommandHandler = {
  name: 'useradd',
  execute: (args, flags = []) => {
    if (args.length === 0) {
      return { stdout: '', stderr: 'useradd: faltan operandos', exitCode: 1 };
    }

    const store = useTerminalStore.getState();
    const operands = [...args];
    let uid: number | undefined;
    let group = '';
    let createHome = flags.includes('-m') || flags.includes('--create-home');
    let pendingUid = flags.includes('-u');
    let pendingGroup = flags.includes('-g');

    for (const flag of flags) {
      if (/^-u=?\d+$/.test(flag)) uid = parseInt(flag.replace(/^-u=?/, ''), 10);
      else if (/^-g=.+$/.test(flag)) group = flag.slice(3);
      else if (/^-g.+$/.test(flag)) group = flag.slice(2);
      else if (flag === '-m' || flag === '--create-home') createHome = true;
    }

    const users: string[] = [];
    for (const value of operands) {
      if (pendingUid && /^\d+$/.test(value)) {
        uid = parseInt(value, 10);
        pendingUid = false;
      } else if (pendingGroup) {
        group = value;
        pendingGroup = false;
      } else if (/^-u=?\d+$/.test(value)) {
        uid = parseInt(value.replace(/^-u=?/, ''), 10);
      } else if (/^-g=.+$/.test(value)) {
        group = value.slice(3);
      } else if (/^-g.+$/.test(value)) {
        group = value.slice(2);
      } else if (value === '-m') {
        createHome = true;
      } else {
        users.push(value);
      }
    }

    const username = users[0];
    if (!username) {
      return { stdout: '', stderr: 'useradd: faltan operandos', exitCode: 1 };
    }

    const passwdNode = store.getNode('/etc/passwd');
    const shadowNode = store.getNode('/etc/shadow');
    if (!passwdNode || !shadowNode) {
      return { stdout: '', stderr: 'useradd: no se puede acceder a /etc/passwd', exitCode: 1 };
    }

    const passwdText = passwdNode.content ?? '';
    if (passwdText.split('\n').some(line => line.split(':')[0] === username)) {
      return { stdout: '', stderr: `useradd: el usuario '${username}' ya existe`, exitCode: 1 };
    }

    const uids = passwdText.split('\n')
      .map(line => parseInt(line.split(':')[2], 10))
      .filter(n => Number.isFinite(n));
    const resolvedUid = uid ?? Math.max(0, ...uids) + 1;
    const groupLine = group
      ? (store.getNode('/etc/group')?.content ?? '').split('\n').find(line => line.split(':')[0] === group)
      : undefined;
    const parsedGid = groupLine ? parseInt(groupLine.split(':')[2], 10) : 1000;
    const gid = Number.isFinite(parsedGid) ? parsedGid : 1000;

    const appendLine = (path: string, line: string) => {
      const node = store.getNode(path);
      if (!node) return false;
      const current = node.content ?? '';
      const content = (current && !current.endsWith('\n') ? current + '\n' : current) + line + '\n';
      return store.setNode(path, { ...node, content });
    };

    if (createHome) store.createDir(`/home/${username}`);
    appendLine('/etc/passwd', `${username}:x:${resolvedUid}:${gid}::/home/${username}:/bin/bash`);
    appendLine('/etc/shadow', `${username}:!:19700:0:99999:7:::`);

    return { stdout: '', stderr: '', exitCode: 0 };
  },
};
