import { describe, it, expect, beforeEach } from 'vitest';
import { useTerminalStore } from '../store/useTerminalStore';
import { executeCommand } from '../engine/executor';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

function meminfoValue(field: string): number {
  const content = useTerminalStore.getState().readFile('/proc/meminfo') ?? '';
  const m = content.match(new RegExp(`^${field}:\\s+(\\d+)`, 'm'));
  return m ? Number(m[1]) : NaN;
}

describe('/proc (Fase 3)', () => {
  it('cpuinfo: 4 procesadores idénticos, coherentes con dmesg', () => {
    const cpuinfo = useTerminalStore.getState().readFile('/proc/cpuinfo') ?? '';
    const processors = cpuinfo.match(/^processor\t:/gm) ?? [];
    expect(processors).toHaveLength(4);
    expect(cpuinfo).toContain('model name\t: AMD (simulado) Quad-Core Processor');
    expect(cpuinfo).toContain('bogomips\t: 6400.00');
    expect(executeCommand('dmesg').stdout).toContain('CPU3: AMD (simulado) Quad-Core Processor, bogomips 6400.00');
  });

  it('meminfo coincide con las constantes de free', () => {
    expect(meminfoValue('MemTotal')).toBe(16328248);
    expect(meminfoValue('MemFree')).toBe(2195456);
    expect(meminfoValue('MemAvailable')).toBe(5271552);
    expect(meminfoValue('SwapTotal')).toBe(2097152);
    expect(meminfoValue('SwapFree')).toBe(1629696);
    // Buffers + Cached = búfer/caché de `free` (5006904 kB); Shmem = shared.
    expect(meminfoValue('Buffers') + meminfoValue('Cached')).toBe(5006904);
    expect(meminfoValue('Shmem')).toBe(1048576);
    // MemTotal - MemFree - Buffers - Cached = memoria usada de `free`.
    const used = meminfoValue('MemTotal') - meminfoValue('MemFree') - meminfoValue('Buffers') - meminfoValue('Cached');
    expect(used).toBe(9125888);
  });

  it('loadavg y uptime coinciden con el comando uptime', () => {
    const loadavg = useTerminalStore.getState().readFile('/proc/loadavg') ?? '';
    expect(loadavg.trim().startsWith('0.15 0.10 0.05')).toBe(true);
    const up = useTerminalStore.getState().readFile('/proc/uptime') ?? '';
    const secs = Number(up.split(/\s+/)[0]);
    expect(secs).toBeGreaterThan(94000);
    expect(secs).toBeLessThan(95000); // 1 día 2:15 = 94500 s
  });

  it('/proc/stat existe con líneas cpu agregadas y por núcleo', () => {
    const stat = useTerminalStore.getState().readFile('/proc/stat') ?? '';
    expect(stat).toMatch(/^cpu {2}/m);
    expect(stat).toMatch(/^cpu3 /m);
    expect(stat).toContain('processes');
    // btime = boot de la sesión (hora real menos el uptime fijo).
    const btime = Number(stat.match(/^btime (\d+)$/m)?.[1]);
    expect(Math.abs(btime - Math.floor(useTerminalStore.getState().bootAt / 1000))).toBeLessThanOrEqual(2);
  });

  it('grep sobre /proc funciona como en un sistema real', () => {
    expect(executeCommand("grep MemTotal /proc/meminfo").stdout).toContain('16328248');
    expect(executeCommand("grep -c processor /proc/cpuinfo").stdout.trim()).toBe('4');
  });
});
