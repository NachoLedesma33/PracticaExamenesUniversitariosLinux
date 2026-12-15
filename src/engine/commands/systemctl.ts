import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { formatTable } from '../table';
import {
  SERVICES, TARGETS, appendJournal, findService, isServiceActive, isServiceEnabled,
  normalizeUnit, startServiceProcess, stopServiceProcess, type ServiceDef,
} from '../services';
import { formatAgo, formatSystemctlSince } from '../../utils/sim-clock';

const VERBS = new Set([
  'status', 'start', 'stop', 'restart', 'reload', 'is-active', 'is-enabled',
  'enable', 'disable', 'list-units', 'daemon-reload',
]);

function notFound(unit: string): { stdout: string; stderr: string; exitCode: number } {
  return { stdout: '', stderr: `Unit ${unit} could not be found.\n`, exitCode: 4 };
}

function accessDenied(verb: string, unit: string, def?: ServiceDef | null) {
  if (def) appendJournal('systemd[1]', `Failed to ${verb} ${unit}: Access denied`);
  const target = unit ? ` ${unit}` : '';
  return {
    stdout: '',
    stderr: `Failed to ${verb}${target}: Access denied\n(esta operación requiere root: probá con sudo)\n`,
    exitCode: 1,
  };
}

function statusBlock(def: ServiceDef, enabled: boolean): string {
  const active = isServiceActive(def);
  const bootAt = useTerminalStore.getState().bootAt ?? Date.now();
  const since = `${formatSystemctlSince(bootAt)}; ${formatAgo(bootAt)}`;
  const lines = [
    `● ${def.unit} - ${def.description}`,
    `     Loaded: loaded (/lib/systemd/system/${def.unit}; ${enabled ? 'enabled' : 'disabled'}; vendor preset: enabled)`,
    active
      ? `     Active: active (running) since ${since}`
      : `     Active: inactive (dead) since ${since}`,
  ];
  if (active) {
    lines.push(
      `   Main PID: ${def.pid} (${def.procCmd})`,
      '      Tasks: 1 (limit: 4915)',
      `     Memory: ${def.memoryLabel}`,
      `     CGroup: /system.slice/${def.unit}`,
      `             └─${def.pid} ${def.execPath} -D`,
    );
  }
  return lines.join('\n') + '\n';
}

function listUnits(): string {
  const rows: (string | number)[][] = [
    ...SERVICES.map((s) => [
      s.unit, 'loaded', isServiceActive(s) ? 'active' : 'inactive',
      isServiceActive(s) ? 'running' : 'dead', s.description,
    ]),
    ...TARGETS.map((t) => [t.unit, 'loaded', 'active', 'active', t.description]),
  ].sort((a, b) => String(a[0]).localeCompare(String(b[0])));
  const table = formatTable(
    [{ header: 'UNIT' }, { header: 'LOAD' }, { header: 'ACTIVE' }, { header: 'SUB' }, { header: 'DESCRIPTION' }],
    rows,
  );
  const footer = `\nLOAD   = Reflects whether the unit definition was properly loaded.\nACTIVE = The high-level unit activation state.\nSUB    = The low-level unit activation state, values and semantics.\n`;
  return table + '\n' + footer;
}

export const systemctlCmd: CommandHandler = {
  name: 'systemctl',
  execute: (args) => {
    const store = useTerminalStore.getState();
    const [verbRaw, ...rest] = args;
    const verb = (verbRaw ?? 'list-units').toLowerCase();

    if (!VERBS.has(verb)) {
      return { stdout: '', stderr: `systemctl: orden desconocida '${verbRaw ?? ''}'\n`, exitCode: 1 };
    }
    if (verb === 'daemon-reload') {
      if (store.user !== 'root') return accessDenied('daemon-reload', '');
      appendJournal('systemd[1]', 'Reloading configuration of the system manager');
      return { stdout: '', stderr: '', exitCode: 0 };
    }
    if (verb === 'list-units') return { stdout: listUnits(), stderr: '', exitCode: 0 };

    const unitArg = rest[0];
    if (!unitArg) {
      if (verb === 'status') return { stdout: listUnits(), stderr: '', exitCode: 0 };
      return { stdout: '', stderr: `systemctl: falta la unidad (uso: systemctl ${verb} <unidad>)\n`, exitCode: 1 };
    }
    const unit = normalizeUnit(unitArg);
    const def = findService(unit);
    if (!def) return notFound(unit);
    const enabled = isServiceEnabled(store, unit);
    const active = isServiceActive(def);

    switch (verb) {
      case 'status':
        return { stdout: statusBlock(def, enabled), stderr: '', exitCode: active ? 0 : 3 };
      case 'is-active':
        return { stdout: `${active ? 'active' : 'inactive'}\n`, stderr: '', exitCode: active ? 0 : 3 };
      case 'is-enabled':
        return { stdout: `${enabled ? 'enabled' : 'disabled'}\n`, stderr: '', exitCode: enabled ? 0 : 1 };
      case 'start': case 'stop': case 'restart': case 'reload': {
        if (store.user !== 'root') return accessDenied(verb, unit, def);
        const errShell = def.unit === 'systemd.service' && verb !== 'reload';
        if (errShell) {
          appendJournal('systemd[1]', `Failed to ${verb} systemd.service: Operation refused, unit systemd.service cannot be ${verb === 'stop' ? 'stopped' : 'restarted'}`);
          return { stdout: '', stderr: `Failed to ${verb} ${unit}: Operation refused, unit ${unit} cannot be stopped.\n`, exitCode: 1 };
        }
        if (verb === 'reload') {
          if (!active) return { stdout: '', stderr: `Failed to reload ${unit}: Unit is not active.\n`, exitCode: 1 };
          appendJournal('systemd[1]', `Reloaded ${unit}.`);
          return { stdout: '', stderr: '', exitCode: 0 };
        }
        if (verb === 'stop') {
          if (stopServiceProcess(def)) appendJournal('systemd[1]', `Stopped ${unit}.`);
          return { stdout: '', stderr: '', exitCode: 0 };
        }
        // start / restart
        const changed = startServiceProcess(def);
        if (changed) appendJournal('systemd[1]', `Started ${unit}.`);
        else if (verb === 'restart') appendJournal('systemd[1]', `Restarted ${unit}.`);
        return { stdout: '', stderr: '', exitCode: 0 };
      }
      case 'enable': case 'disable': {
        if (store.user !== 'root') return accessDenied(verb, unit, def);
        const next = verb === 'enable';
        store.updateSession?.({ servicesEnabled: { ...(store.servicesEnabled ?? {}), [unit]: next } });
        appendJournal('systemd[1]', `${next ? 'Enabled' : 'Disabled'} ${unit}.`);
        const link = `/etc/systemd/system/multi-user.target.wants/${unit}`;
        const stdout = next
          ? `Created symlink ${link} → /lib/systemd/system/${unit}.\n`
          : `Removed "${link}".\n`;
        return { stdout, stderr: '', exitCode: 0 };
      }
      default:
        return { stdout: '', stderr: `systemctl: orden desconocida '${verb}'\n`, exitCode: 1 };
    }
  },
};
