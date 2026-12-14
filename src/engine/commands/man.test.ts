import { describe, it, expect, beforeEach } from 'vitest';
import { man, helpCmd, helpTextFor } from './man';
import { commandRegistry } from './index';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

function canonicalNames(): string[] {
  const names = new Set<string>();
  for (const handler of Object.values(commandRegistry)) names.add(handler.name);
  return [...names].sort();
}

/** Nombre como palabra completa, escapando metacaracteres (p. ej. `[`). */
function asWord(name: string): RegExp {
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^A-Za-z0-9_])${esc}([^A-Za-z0-9_]|$)`);
}

describe('man', () => {
  it('general help lists every registered command', () => {
    const out = man.execute([], []).stdout;
    for (const name of canonicalNames()) {
      expect(out, `falta ${name} en man sin argumentos`).toMatch(asWord(name));
    }
  });

  it('has a manual page for every registered command', () => {
    for (const name of canonicalNames()) {
      const out = man.execute([name], []).stdout;
      expect(out, `sin página para ${name}`).not.toContain('No hay entrada manual');
      expect(out).toContain(`${name}(`);
    }
  });

  it('documents checklist options', () => {
    expect(man.execute(['ls'], []).stdout).toContain('-d');
    expect(man.execute(['ls'], []).stdout).toContain('-p');
    expect(man.execute(['grep'], []).stdout).toContain('-q');
    expect(man.execute(['grep'], []).stdout).toContain('-n');
    expect(man.execute(['tail'], []).stdout).toContain('+N');
    expect(man.execute(['cmp'], []).stdout).toContain('-l');
    expect(man.execute(['passwd'], []).stdout).toContain('passwd');
    expect(man.execute(['shutdown'], []).stdout).toContain('-c');
    expect(man.execute(['ps'], []).stdout).toContain('--no-headers');
    expect(man.execute(['umask'], []).stdout).toContain('027');
    expect(man.execute(['chattr'], []).stdout).toContain('+i');
  });

  it('passwd is registered', () => {
    expect(commandRegistry['passwd']?.name).toBe('passwd');
  });

  it('help is registered and mirrors man', () => {
    expect(commandRegistry['help']?.name).toBe('help');
    expect(helpCmd.execute([], []).stdout).toBe(helpTextFor('help'));
    expect(helpCmd.execute(['ls'], []).stdout).toContain('ls(1)');
  });

  it('helpTextFor handles help, help <cmd>, unknown topic and non-help input', () => {
    const general = helpTextFor('help');
    expect(general).not.toBeNull();
    for (const name of canonicalNames()) {
      expect(general!, `falta ${name} en help`).toMatch(asWord(name));
    }
    expect(general).toContain('resetfs');

    expect(helpTextFor('help ls')).toContain('ls(1)');
    expect(helpTextFor('help grep')).toContain('-q');
    expect(helpTextFor('help noexiste')).toContain('No hay entrada manual');
    expect(helpTextFor('ls -l')).toBeNull();
    expect(helpTextFor('helpme')).toBeNull();
  });
});
