import type { CommandHandler } from '../../types';
import { formatCells, measureWidths, type ColumnSpec } from '../table';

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

    void wide; // las etiquetas son las mismas; cambia solo el muestreo -s
    const labels = ['total', 'usada', 'libre', 'compartida', 'búfer/caché', 'disponible'];
    const columns: ColumnSpec[] = labels.map((header) => ({ header, align: 'right' }));
    const memRow = [KB.memTotal, KB.memUsed, KB.memFree, KB.memShared, KB.memBuff, KB.memAvail].map(conv);
    const swapRow = [conv(KB.swapTotal), conv(KB.swapUsed), conv(KB.swapFree), '', '', ''];
    const totalRow = showTotal ? [conv(KB.memTotal + KB.swapTotal), '', '', '', '', ''] : null;
    const allRows = totalRow ? [memRow, swapRow, totalRow] : [memRow, swapRow];
    // Anchos según los valores ya convertidos: en -b las cifras son largas
    // y el encabezado se corre con ellas en vez de quedar desalineado.
    const widths = measureWidths(columns, allRows);
    const labelW = Math.max('Mem:'.length, 'Swap:'.length, ...(totalRow ? ['Total:'.length] : []));
    const line = (label: string, row: (string | number)[]) =>
      `${label.padEnd(labelW)}  ${formatCells(row, widths, columns, ' ')}`.trimEnd();
    const header = `${''.padEnd(labelW)}  ${formatCells(labels, widths, columns, ' ')}`.trimEnd();

    const blocks: string[] = [];
    for (let i = 0; i < samples; i++) blocks.push([header, line('Mem:', memRow), line('Swap:', swapRow)].join('\n'));
    let out = blocks.join('\n') + '\n';
    if (totalRow) out += '\n' + line('Total:', totalRow) + '\n';
    return { stdout: out, stderr: '', exitCode: 0 };
  },
};
