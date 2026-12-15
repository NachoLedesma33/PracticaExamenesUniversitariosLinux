import { describe, it, expect } from 'vitest';
import { executeCommand } from '../executor';

describe('date', () => {
  it('sin argumentos: fecha fija del simulador', () => {
    const r = executeCommand('date');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('Wed Jun  3 12:00:00 ART 2026\n');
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

  it('-d válido relativo (+1 day)', () => {
    const r = executeCommand("date -d '+1 day' +%Y-%m-%d");
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('2026-06-04\n');
  });

  it('+FORMATO sobre fecha fija', () => {
    const r = executeCommand('date +%Y%m%d_%H%M');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toBe('20260603_1200\n');
  });
});
