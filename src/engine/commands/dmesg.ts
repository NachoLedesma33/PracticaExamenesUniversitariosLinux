import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath } from '../../utils';
import { pathErrorKind, PATH_ERROR_MESSAGES } from '../path-error';

// Buffer del kernel (arco de arranque). La memoria coincide con la de
// `free` (16328248 KB) y los pids con la tabla de procesos del simulador.
const BOOT_LOG: string[] = [
  '[    0.000000] Linux version 6.8.0-simulador (gcc-13) #1 SMP PREEMPT_DYNAMIC',
  '[    0.000000] Command line: BOOT_IMAGE=/vmlinuz-6.8 root=/dev/sda2 ro quiet',
  '[    0.000000] BIOS-provided physical RAM map:',
  '[    0.100000] Memory: 16328248K/16777216K available (18432K kernel code, 4096K rwdata)',
  '[    0.250000] CPU0: AMD (simulado) Quad-Core Processor, bogomips 6400.00',
  '[    0.260000] CPU1: AMD (simulado) Quad-Core Processor, bogomips 6400.00',
  '[    0.270000] CPU2: AMD (simulado) Quad-Core Processor, bogomips 6400.00',
  '[    0.280000] CPU3: AMD (simulado) Quad-Core Processor, bogomips 6400.00',
  '[    0.300000] SCSI subsystem initialized',
  '[    0.600000] scsi 0:0:0:0: Direct-Access ATA VBOX HARDDISK',
  '[    0.900000] sda: 209715200 512-byte logical blocks: (107 GB/100 GiB)',
  '[    1.100000] EXT4-fs (sda2): mounted filesystem 3f2a1b4c-sim with ordered data mode',
  '[    1.200000] EXT4-fs (sda1): mounted filesystem readonly',
  '[    1.350000] systemd[1]: Started Daily apt download activities.',
  '[    1.500000] systemd[1]: Started OpenBSD Secure Shell server.',
  '[    1.800000] sshd[812]: Server listening on 0.0.0.0 port 22.',
  '[    1.900000] cron[900]: (CRON) INFO (pidfile fd = 3)',
  '[    2.100000] polkitd[950]: Started',
  '[    2.400000] login[1234]: pam_unix(login:session): session opened for user usuario(uid=1000)',
];

export const dmesgCmd: CommandHandler = {
  name: 'dmesg',
  execute: (args) => {
    const store = useTerminalStore.getState();

    // Con archivos, GNU dmesg imprime el contenido de esos archivos.
    if (args.length > 0) {
      const out: string[] = [];
      const errs: string[] = [];
      for (const arg of args) {
        const resolved = resolvePath(store.cwd, arg);
        const content = store.readFile(resolved);
        if (content === null) {
          const kind = pathErrorKind(store, resolved, arg) ?? 'ENOENT';
          errs.push(`dmesg: ${arg}: ${PATH_ERROR_MESSAGES[kind]}`);
          continue;
        }
        out.push(content.endsWith('\n') ? content.slice(0, -1) : content);
      }
      return {
        stdout: out.join('\n') + (out.length ? '\n' : ''),
        stderr: errs.join('\n'),
        exitCode: errs.length > 0 ? 1 : 0,
      };
    }

    return { stdout: BOOT_LOG.join('\n') + '\n', stderr: '', exitCode: 0 };
  },
};
