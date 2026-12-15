import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
  useTerminalStore.setState({ hostname: 'sopractica' });
});

describe('hostname', () => {
  it('sin args imprime el nombre del host de la sesión', () => {
    const r = executeCommand('hostname');
    expect(r.exitCode).toBe(0);
    expect(r.stdout.trim()).toBe('sopractica');
    expect(executeCommand('hostname -s').stdout.trim()).toBe('sopractica');
  });

  it('cambiar el nombre requiere root; con sudo funciona', () => {
    const denied = executeCommand('hostname nuevo-nombre');
    expect(denied.exitCode).toBe(1);
    expect(executeCommand('hostname').stdout.trim()).toBe('sopractica');
    const ok = executeCommand('sudo hostname servidor1');
    expect(ok.exitCode).toBe(0);
    expect(executeCommand('hostname').stdout.trim()).toBe('servidor1');
  });
});

describe('uname', () => {
  it('sin flags imprime Linux; -a imprime todo en orden', () => {
    expect(executeCommand('uname').stdout.trim()).toBe('Linux');
    const all = executeCommand('uname -a').stdout.trim();
    expect(all).toContain('Linux sopractica 6.8.0-simulador');
    expect(all).toContain('x86_64');
    expect(all.endsWith('GNU/Linux')).toBe(true);
  });

  it('flags sueltas respetan el orden canónico s n r v m p i o', () => {
    expect(executeCommand('uname -mn').stdout.trim()).toBe('sopractica x86_64');
    expect(executeCommand('uname -r').stdout.trim()).toBe('6.8.0-simulador');
  });
});

describe('lsblk', () => {
  it('lista discos y particiones con puntos de montaje reales', () => {
    const r = executeCommand('lsblk');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('NAME');
    expect(r.stdout).toContain('sda');
    expect(r.stdout).toContain('sda1');
    expect(r.stdout).toContain('/home');
    expect(r.stdout).toContain('sdc1');
    expect(r.stdout).toContain('/media/KINGSTON');
  });

  it('-p rutas completas; -d solo discos; -f incluye FSTYPE', () => {
    expect(executeCommand('lsblk -p').stdout).toContain('/dev/sda1');
    const disksOnly = executeCommand('lsblk -d').stdout;
    expect(disksOnly).toContain('sda');
    expect(disksOnly).not.toContain('sda1');
    const fs = executeCommand('lsblk -f').stdout;
    expect(fs).toContain('FSTYPE');
    expect(fs).toContain('ext4');
  });

  it('filtro por dispositivo; desconocido sale 1', () => {
    const one = executeCommand('lsblk /dev/sdb').stdout;
    expect(one).toContain('sdb1');
    expect(one).not.toContain('sda1');
    expect(executeCommand('lsblk /dev/sdz9').exitCode).toBe(1);
  });
});

describe('last', () => {
  it('lista las sesiones actuales (todavía activo) y el footer wtmp', () => {
    const r = executeCommand('last');
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toContain('usuario');
    expect(r.stdout).toContain('pts/0');
    expect(r.stdout).toContain('todavía activo');
    expect(r.stdout).toContain('alumno20');
    expect(r.stdout).toContain('wtmp begins');
  });

  it('-n limita; filtro por usuario', () => {
    const one = executeCommand('last -n 1').stdout;
    expect(one).toContain('alumno20');
    expect(one).not.toContain('usuario');
    const filtered = executeCommand('last usuario').stdout;
    expect(filtered).toContain('usuario');
    expect(filtered).not.toContain('alumno20');
  });
});
