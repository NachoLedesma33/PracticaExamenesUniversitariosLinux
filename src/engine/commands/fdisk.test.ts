import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('fdisk', () => {
  it('-l lista todos los discos y particiones', () => {
    const r = executeCommand('fdisk -l');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('/dev/sda');
    expect(r.stdout).toContain('/dev/sda1');
    expect(r.stdout).toContain('/dev/sdb1');
  });

  it('alinea particiones: Fin/Sectores terminan bajo su encabezado', () => {
    const r = executeCommand('fdisk -l');
    const all = r.stdout.split('\n');
    const header = all.find((l) => l.includes('Disposit.')) ?? '';
    const data = all.filter((l) => l.startsWith('/dev/sd'));
    expect(data.length).toBeGreaterThan(0);
    const finEnd = header.indexOf('Fin') + 3;
    const secEnd = header.indexOf('Sectores') + 8;
    for (const line of data) {
      expect(line.indexOf('1000000') + 7).toBe(finEnd);
      expect(line.indexOf('998000') + 6).toBe(secEnd);
    }
  });

  it('-l /dev/sdb filtra a ese disco', () => {
    const r = executeCommand('fdisk -l /dev/sdb');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('/dev/sdb1');
    expect(r.stdout).not.toContain('/dev/sda1');
  });

  it('-l sobre disco inexistente: exit 1', () => {
    const r = executeCommand('fdisk -l /dev/nope123');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('no existe el dispositivo');
  });

  it('sin -l sobre disco inexistente reporta que no existe (no modo interactivo)', () => {
    const r = executeCommand('fdisk /dev/nope123');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('No existe el dispositivo');
    expect(r.stderr).not.toContain('interactivo');
  });

  it('sin -l sobre disco válido sugiere fdisk -l', () => {
    const r = executeCommand('fdisk /dev/sda');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('fdisk -l /dev/sda');
  });
});
