/**
 * Reloj del simulador, unificado con la hora REAL del sistema:
 * la máquina "arrancó" hace UPTIME_SECONDS (1 día, 2:15) respecto del
 * instante actual. Así `date`, `uptime`, `w`, `top`, `ps` (stime), `who`,
 * `last`, `at`, journal y /proc cuentan la misma historia el día que sea.
 * El instante de boot de cada sesión vive en `SessionData.bootAt`.
 */

export const UPTIME_SECONDS = 94500; // 1 día, 2 h 15 min

export const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** Boot simulado para un instante dado: ahora menos el uptime fijo. */
export function bootTimeMs(nowMs: number = Date.now()): number {
  return nowMs - UPTIME_SECONDS * 1000;
}

/** Segundos desde el boot de sesión (o desde el boot simulado por defecto). */
export function uptimeSeconds(bootAt?: number, nowMs: number = Date.now()): number {
  const boot = bootAt ?? bootTimeMs(nowMs);
  return Math.max(0, Math.floor((nowMs - boot) / 1000));
}

/** `HH:MM:SS` hora local. */
export function formatClock(d: Date): string {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

/** `HH:MM` hora local. */
export function formatClockHM(d: Date): string {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/** Duración estilo procps: `1 day,  2:15` (o `2:15` / `3 min` si es corto). */
export function formatUptimeShort(totalSeconds: number): string {
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  if (days > 0) {
    return `${days} day${days > 1 ? 's' : ''}, ${String(hours).padStart(2, ' ')}:${pad2(mins)}`;
  }
  if (hours > 0) return `${hours}:${pad2(mins)}`;
  return `${mins} min`;
}

/** FORMATO de `ps` para procesos de/boot: `Jun09` (mes + día con cero). */
export function formatStime(ms: number): string {
  const d = new Date(ms);
  return `${MONTHS_SHORT[d.getMonth()]}${pad2(d.getDate())}`;
}

/** `Wed Jun 10 14:30:00 2026` (formato de `at`/`atq`). */
export function formatAtTime(d: Date): string {
  const day = String(d.getDate()).padStart(2, ' ');
  return `${WEEKDAYS_SHORT[d.getDay()]} ${MONTHS_SHORT[d.getMonth()]} ${day} ${formatClock(d)} ${d.getFullYear()}`;
}

/** `2026-06-09 09:00` (loginAt de sesiones, como lo muestra `who`). */
export function formatLoginAt(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/** `Jun 09 09:00:00` (sello de syslog/journal). */
export function formatSyslogStamp(ms: number): string {
  const d = new Date(ms);
  return `${MONTHS_SHORT[d.getMonth()]} ${pad2(d.getDate())} ${formatClock(d)}`;
}

/** `Tue 2026-06-09 09:00:00 UTC` (Active since de systemctl). */
export function formatSystemctlSince(ms: number): string {
  const d = new Date(ms);
  const day = String(d.getDate()).padStart(2, ' ');
  return `${WEEKDAYS_SHORT[d.getDay()]} ${MONTHS_SHORT[d.getMonth()]} ${day} ${d.getFullYear()} ${formatClock(d)} UTC`;
}

/** Duración "hace cuánto": `1 day 2h 15min ago` (estilo systemctl). */
export function formatAgo(fromMs: number, nowMs: number = Date.now()): string {
  const totalMin = Math.max(0, Math.floor((nowMs - fromMs) / 60000));
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  if (days > 0) return `${days} day${days > 1 ? 's' : ''} ${hours}h ${mins}min ago`;
  if (hours > 0) return `${hours}h ${mins}min ago`;
  return `${mins}min ago`;
}
