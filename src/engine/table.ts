export type ColumnAlign = 'left' | 'right';

export interface ColumnSpec {
  header: string;
  align?: ColumnAlign;
}

/** Ancho de cada columna: el máximo entre el encabezado y todas las celdas. */
export function measureWidths(columns: readonly ColumnSpec[], rows: readonly (readonly (string | number)[])[]): number[] {
  return columns.map((col, i) => {
    let width = col.header.length;
    for (const row of rows) width = Math.max(width, String(row[i] ?? '').length);
    return width;
  });
}

export function formatCells(
  cells: readonly (string | number)[],
  widths: readonly number[],
  columns: readonly ColumnSpec[],
  separator = ' ',
): string {
  return cells.map((cell, i) => {
    const s = String(cell ?? '');
    return columns[i]?.align === 'right' ? s.padStart(widths[i]) : s.padEnd(widths[i]);
  }).join(separator);
}

export function formatTable(
  columns: readonly ColumnSpec[],
  rows: readonly (readonly (string | number)[])[],
  separator = ' ',
): string {
  const widths = measureWidths(columns, rows);
  const header = formatCells(columns.map((c) => c.header), widths, columns, separator).trimEnd();
  const body = rows.map((row) => formatCells(row, widths, columns, separator).trimEnd());
  return [header, ...body].join('\n');
}
