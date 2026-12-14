import { describe, it, expect, beforeEach } from 'vitest';
import { useTerminalStore } from '../store/useTerminalStore';
import { executeCommand } from '../engine/executor';

beforeEach(() => {
  const s = useTerminalStore.getState();
  s.resetFS();
  s.setUser('usuario');
  s.setCwd('/home/usuario');
});

describe('template poblado (entorno realista)', () => {
  it('/tmp tiene archivos regulares y el par hardlink comparte i-nodo', () => {
    const s = useTerminalStore.getState() as any;
    const a = s.getNode('/tmp/prueba.txt');
    const b = s.getNode('/tmp/prueba-hardlink.txt');
    expect(a?.type).toBe('-');
    expect(b?.type).toBe('-');
    expect(a.inode).toBe(b.inode);
    expect(s.getNode('/tmp/tuberia')?.type).toBe('p');
    expect(s.getNode('/tmp/socket')?.type).toBe('s');
    const r = executeCommand(`find /tmp -inum ${a.inode}`);
    expect(r.stdout).toContain('prueba.txt');
    expect(r.stdout).toContain('prueba-hardlink.txt');
  });

  it('ls /tmp y /var/tmp listan contenido', () => {
    const out = executeCommand('ls /tmp').stdout;
    expect(out).toContain('prueba.txt');
    expect(out).toContain('temporal.log');
    expect(executeCommand('ls /var/tmp').stdout).toContain('archivo-var-tmp.txt');
  });

  it('directorios del sistema con contenido base', () => {
    const s = useTerminalStore.getState() as any;
    const files = [
      '/var/log/messages',
      '/var/log/kern.log',
      '/var/log/dpkg.log',
      '/var/spool/cron/crontabs/usuario',
      '/var/spool/mail/usuario',
      '/etc/hosts',
      '/etc/fstab',
      '/etc/motd',
      '/etc/cron.d/backup-diario',
      '/opt/servidor/app.sh',
      '/proc/cpuinfo',
      '/proc/meminfo',
      '/root/.bashrc',
      '/usr/share/dict/words',
      '/boot/grub/grub.cfg',
      '/srv/www/index.html',
      '/sys/kernel/hostname',
    ];
    for (const p of files) {
      expect(s.getNode(p)?.type, p).toBe('-');
    }
    expect(s.readFile('/proc/meminfo')).toContain('MemTotal:       16328248 kB');
    expect(s.getNode('/opt/servidor/app.sh')?.permissions.mode).toContain('x');
    expect(s.getNode('/etc/cron.d/backup-diario')?.permissions.owner).toBe('root');
  });
});
