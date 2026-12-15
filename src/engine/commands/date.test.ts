import { describe, it, expect } from 'vitest';
import { executeCommand } from '../executor';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad2 = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

describe('date', () => {
  it('sin argumentos: fecha y hora ACTUALES del sistema (no fija)', () => {
    const before = new Date();
    const r = executeCommand('date');
    const after = new Date();
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toMatch(/^(Sun|Mon|Tue|Wed|Thu|Fri|Sat) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) [ 0-9]\d \d\d:\d\d:\d\d ART \d{4}\n$/);
    // Mes/día/año dentro de la ventana [before, after] de la llamada.
    const stamp = (d: Date) => `${MONTHS[d.getMonth()]} ${String(d.getDate()).padStart(2, ' ')}`;
    expect([stamp(before), stamp(after)]).toContain(r.stdout.split(' ').slice(1, 3).join(' '));
    expect(r.stdout).toContain(String(before.getFullYear()));
  });

  it('-d con fecha inválida: exit 1, stderr, sin fecha falsa', () => {
    const r = executeCommand('date -d basura123');
    expect(r.exitCode).toBe(1);
    expect(r.stdout).toBe('');
    expect(r.stderr.toLowerCase()).toMatch(/invalid date|fecha inválida/);
    expect(r.stderr).toContain('basura123');
  });

  it('-d sin valor: exit 1', () => {
    const r = executeCommand('date -d');
    expect(r.exitCode).toBe(1);
    expect(r.stdout).toBe('');
  });

  it('-d válido con +FORMATO', () => {
    const r = executeCommand('date -d 2024-01-15 +%Y-%m-%d');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('2024-01-15\n');
  });

  it('-d válido relativo (+1 day): mañana según el reloj real', () => {
    const before = new Date(); before.setDate(before.getDate() + 1);
    const r = executeCommand("date -d '+1 day' +%Y-%m-%d");
    const after = new Date(); after.setDate(after.getDate() + 1);
    expect(r.exitCode).toBe(0);
    expect([ymd(before), ymd(after)]).toContain(r.stdout.trim());
  });

  it('+FORMATO sobre la fecha actual', () => {
    const before = new Date();
    const r = executeCommand('date +%Y-%m-%d');
    const after = new Date();
    expect(r.exitCode).toBe(0);
    expect([ymd(before), ymd(after)]).toContain(r.stdout.trim());
  });
});
