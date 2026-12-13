import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';

export interface UseraddParsed {
  uid?: number;
  group?: string;
  extraGroups: string[];
  home?: string;
  gecos: string;
  shell: string;
  expiry?: string;
  createHome: boolean;
  username?: string;
}

export function parseUseraddArgs(args: string[], flags: string[]): UseraddParsed {
  const operands = [...args];
  const p: UseraddParsed = { extraGroups: [], gecos: '', shell: '/bin/bash', createHome: false };

  const needValue = (flag: string): string | undefined => {
    const long = flag.match(/^--([a-z-]+)=(.+)$/);
    if (long) return long[2];
    return operands.shift();
  };

  for (const flag of flags) {
    if (flag === '-m' || flag === '--create-home') p.createHome = true;
    else if (flag === '-u' || flag === '--uid') { const v = needValue(flag); if (v !== undefined) p.uid = parseInt(v, 10); }
    else if (/^-u\d+$/.test(flag)) p.uid = parseInt(flag.slice(2), 10);
    else if (/^-u=\d+$/.test(flag)) p.uid = parseInt(flag.slice(3), 10);
    else if (/^--uid=\d+$/.test(flag)) p.uid = parseInt(flag.slice(6), 10);
    else if (flag === '-g' || flag === '--gid') p.group = needValue(flag);
    else if (/^-g.+/.test(flag) && flag.length > 2 && !flag.startsWith('--')) p.group = flag.slice(flag.startsWith('-g=') ? 3 : 2);
    else if (flag === '-G' || flag === '--groups') { const v = needValue(flag); if (v) p.extraGroups.push(...v.split(',').filter(Boolean)); }
    else if (/^-G.+/.test(flag) && flag.length > 2 && !flag.startsWith('--')) p.extraGroups.push(...flag.slice(flag.startsWith('-G=') ? 3 : 2).split(',').filter(Boolean));
    else if (flag === '-d' || flag === '--home-dir' || flag === '--home') p.home = needValue(flag);
    else if (/^-d.+/.test(flag) && flag.length > 2 && !flag.startsWith('--')) p.home = flag.slice(flag.startsWith('-d=') ? 3 : 2);
    else if (flag === '-c' || flag === '--comment' || flag === '--gecos') p.gecos = needValue(flag) ?? '';
    else if (/^-c.+/.test(flag) && flag.length > 2 && !flag.startsWith('--')) p.gecos = flag.slice(flag.startsWith('-c=') ? 3 : 2);
    else if (flag === '-s' || flag === '--shell') p.shell = needValue(flag) ?? p.shell;
    else if (/^-s.+/.test(flag) && flag.length > 2 && !flag.startsWith('--')) p.shell = flag.slice(flag.startsWith('-s=') ? 3 : 2);
    else if (flag === '-e' || flag === '--expiredate') p.expiry = needValue(flag);
    else if (/^-e.+/.test(flag) && flag.length > 2 && !flag.startsWith('--')) p.expiry = flag.slice(flag.startsWith('-e=') ? 3 : 2);
  }

  p.username = operands[0];
  return p;
}

export function createUser(parsed: UseraddParsed): { stdout: string; stderr: string; exitCode: number } {
  const store = useTerminalStore.getState() as any;
  const { username } = parsed;
  if (!username) return { stdout: '', stderr: 'useradd: faltan operandos', exitCode: 1 };

  const passwdNode = store.getNode('/etc/passwd');
  const shadowNode = store.getNode('/etc/shadow');
  if (!passwdNode || !shadowNode) return { stdout: '', stderr: 'useradd: no se puede acceder a /etc/passwd', exitCode: 1 };

  const passwdText = passwdNode.content ?? '';
  if (passwdText.split('\n').some((line: string) => line.split(':')[0] === username)) {
    return { stdout: '', stderr: `useradd: el usuario '${username}' ya existe`, exitCode: 1 };
  }

  const uids = passwdText.split('\n').map((l: string) => parseInt(l.split(':')[2], 10)).filter(Number.isFinite);
  const resolvedUid = parsed.uid ?? Math.max(0, ...uids) + 1;

  const groupContent: string = store.getNode('/etc/group')?.content ?? '';
  const primaryGroupName = parsed.group;
  let gid = 1000;
  if (primaryGroupName) {
    const gl = groupContent.split('\n').find((l: string) => l.split(':')[0] === primaryGroupName);
    if (!gl) return { stdout: '', stderr: `useradd: el grupo '${primaryGroupName}' no existe`, exitCode: 1 };
    gid = parseInt(gl.split(':')[2], 10);
  }

  for (const g of parsed.extraGroups) {
    if (!groupContent.split('\n').some((l: string) => l.split(':')[0] === g)) {
      return { stdout: '', stderr: `useradd: el grupo '${g}' no existe`, exitCode: 1 };
    }
  }

  const home = parsed.home ?? `/home/${username}`;
  const appendLine = (path: string, line: string) => {
    const node = store.getNode(path);
    if (!node) return false;
    const current = node.content ?? '';
    const content = (current && !current.endsWith('\n') ? current + '\n' : current) + line + '\n';
    return store.setNode(path, { ...node, content });
  };

  if (parsed.createHome) store.createDir(home);

  appendLine('/etc/passwd', `${username}:x:${resolvedUid}:${gid}:${parsed.gecos}:${home}:${parsed.shell}`);

  let expireDays = '';
  if (parsed.expiry) {
    const d = new Date(parsed.expiry + 'T00:00:00Z');
    if (!isNaN(d.getTime())) expireDays = String(Math.floor(d.getTime() / 86400000));
  }
  appendLine('/etc/shadow', `${username}:!:19700:0:99999:7::${expireDays}`);

  // grupos secundarios: agregar como miembro en /etc/group
  if (parsed.extraGroups.length > 0) {
    const groupNode = store.getNode('/etc/group');
    if (groupNode) {
      const content = (groupNode.content ?? '').split('\n').map((line: string) => {
        const parts = line.split(':');
        if (!parsed.extraGroups.includes(parts[0])) return line;
        const members = (parts[3] ?? '').split(',').filter(Boolean);
        if (!members.includes(username)) members.push(username);
        return `${parts.slice(0, 3).join(':')}:${members.join(',')}`;
      }).join('\n');
      store.setNode('/etc/group', { ...groupNode, content });
    }
  }

  return { stdout: '', stderr: '', exitCode: 0 };
}

export const useradd: CommandHandler = {
  name: 'useradd',
  execute: (args, flags = []) => createUser(parseUseraddArgs(args, flags)),
};

export const adduser: CommandHandler = {
  name: 'adduser',
  execute: (args, flags = []) => {
    const withHome = flags.includes('-m') ? flags : [...flags, '-m'];
    return createUser(parseUseraddArgs(args, withHome));
  },
};
