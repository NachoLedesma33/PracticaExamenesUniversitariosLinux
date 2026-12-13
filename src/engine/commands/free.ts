import type { CommandHandler } from '../../types';

const KB = {
  memTotal: 16328248, memUsed: 9125888, memFree: 2195456, memShared: 1048576, memBuff: 5006904, memAvail: 5271552,
  swapTotal: 2097152, swapUsed: 467456, swapFree: 1629696,
};

export const free: CommandHandler = {
  name: 'free',
  execute: (args, flags) => {
    const mega = flags.includes('-m') || flags.includes('--mega');
    const giga = flags.includes('-g') || flags.includes('--giga');
    const bytesF = flags.includes('-b') || flags.includes('--bytes');
    const showTotal = flags.includes('-t') || flags.includes('--total');
    const wide = flags.includes('-w') || flags.includes('--wide');

    let samples = 1;
    const sFlag = flags.find((f) => /^-s\d+$/.test(f));
    if (sFlag) samples = parseInt(sFlag.slice(2), 10) || 1;
    else if (flags.includes('-s')) {
      const n = args.find((a) => /^\d+$/.test(a));
      if (n) samples = parseInt(n, 10);
    }
    samples = Math.min(Math.max(samples, 1), 10);

    const conv = (kb: number): number => {
      if (bytesF) return kb * 1024;
      if (mega) return Math.round(kb / 1024);
      if (giga) return Math.round(kb / (1024 * 1024));
      return kb;
    };

    const header = wide
      ? '               total        usada        libre      compartida   búfer/caché     disponible'
      : '        total       usada      libre    compartida  búfer/caché   disponible';
    const block = () => {
      const mem = `Mem:    ${conv(KB.memTotal)}     ${conv(KB.memUsed)}     ${conv(KB.memFree)}        ${conv(KB.memShared)}       ${conv(KB.memBuff)}       ${conv(KB.memAvail)}`;
      const swap = `Swap:    ${conv(KB.swapTotal)}        ${conv(KB.swapUsed)}       ${conv(KB.swapFree)}`;
      return `${header}\n${mem}\n${swap}`;
    };

    const blocks: string[] = [];
    for (let i = 0; i < samples; i++) blocks.push(block());
    let out = blocks.join('\n') + '\n';
    if (showTotal) out += '\n' + `Total:            ${conv(KB.memTotal + KB.swapTotal)} los intendidos\n`.replace(' los intendidos', '');
    return { stdout: out, stderr: '', exitCode: 0 };
  },
};
