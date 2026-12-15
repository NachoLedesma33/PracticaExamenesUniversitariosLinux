import { describe, it, expect, beforeEach } from 'vitest';
import { useTerminalStore } from '../store/useTerminalStore';
import { executeCommand } from '../engine/executor';
import { validateCommand } from '../engine/validation';
import { PARCIAL_1_CHALLENGES } from '../data/parcial1';
import { PARCIAL_3_CHALLENGES } from '../data/parcial3';
import { EXAMEN_FINAL_CHALLENGES } from '../data/final';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setCurrentChallenge(null);
  store.clearHistory();
});

function loadChallenge(id: string) {
  const all = [...PARCIAL_1_CHALLENGES, ...PARCIAL_3_CHALLENGES, ...EXAMEN_FINAL_CHALLENGES];
  const ch = all.find(c => c.id === id);
  if (!ch) throw new Error(`Challenge ${id} not found`);
  const store = useTerminalStore.getState();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
  store.importChallenges([ch]);
  store.setCurrentChallenge(ch.id);
  if (ch.initialState) {
    ch.initialState(useTerminalStore.getState());
  }
  return ch;
}

async function solveAndValidate(id: string, solution: string) {
  const ch = loadChallenge(id);
  const result = executeCommand(solution);
  const validation = await validateCommand(solution, result.exitCode);
  return { ch, result, validation };
}

describe('Parcial 1 — Exercise Integration', () => {
  it('E7.1: p1-01 (login) — state validates user', () => {
    const ch = loadChallenge('p1-01');
    useTerminalStore.getState().setUser('alumnoxx');
    expect(ch.validateState?.(useTerminalStore.getState())).toBeNull();
  });

  it('E7.2: p1-02 (mkdir) — mkdir dire/lista creates directory', async () => {
    const { validation } = await solveAndValidate('p1-02', 'mkdir dire/lista');
    expect(validation.passed).toBe(true);
  });

  it('E7.4: p1-04 (cat > dire/let10) — state validates file exists after creation', async () => {
    const { validation } = await solveAndValidate('p1-04', 'cat > dire/let10');
    expect(validation.passed).toBe(true);
  });

  it('E7.5: p1-05 (cd dire/grupo) — state validates cwd', async () => {
    const { validation } = await solveAndValidate('p1-05', 'cd dire/grupo');
    expect(validation.passed).toBe(true);
  });

  it('E7.8: p1-09 (ln) — link works without prior touch and shares inode', async () => {
    loadChallenge('p1-09');
    const store = useTerminalStore.getState();
    expect(store.getNode('/home/usuario/dire/num10')).toBeTruthy();
    const result = executeCommand('ln ../num10 ../enlanum');
    expect(result.exitCode).toBe(0);
    const validation = await validateCommand('ln ../num10 ../enlanum', result.exitCode);
    expect(validation.passed).toBe(true);
    expect(store.getNode('/home/usuario/dire/enlanum')?.inode).toBe(
      store.getNode('/home/usuario/dire/num10')?.inode
    );
  });

  it('p1-09 hints do not mention filesystem boundaries (hard link is intra-FS)', () => {
    const c = PARCIAL_1_CHALLENGES.find((x) => x.id === 'p1-09')!;
    expect(c.hints).toBeDefined();
    for (const h of c.hints!) expect(h.toLowerCase()).not.toContain('sistema de archivos');
  });

  it('E7.9: p1-10 (ls -i) — command regex matches', async () => {
    const { validation } = await solveAndValidate('p1-10', 'ls -i ../lista');
    expect(validation.passed).toBe(true);
  });

  it('p1-11 (cp) — state validates copy exists', async () => {
    const { validation } = await solveAndValidate('p1-11', 'cp ../../letras ../copilet');
    expect(validation.passed).toBe(true);
  });

  it('p1-13 (cd ..) — state validates cwd changes to dire', async () => {
    const { validation } = await solveAndValidate('p1-13', 'cd ..');
    expect(validation.passed).toBe(true);
  });

  it('p1-22 (ls -l) — command regex matches', async () => {
    const { validation } = await solveAndValidate('p1-22', 'ls -l');
    expect(validation.passed).toBe(true);
  });

  it('p1-25 (cat concat) — command regex matches', async () => {
    const { validation } = await solveAndValidate('p1-25', 'cat ../notas ../num10');
    expect(validation.passed).toBe(true);
  });

  it('p1-40 (pwd) — command regex matches', async () => {
    const { validation } = await solveAndValidate('p1-40', 'pwd');
    expect(validation.passed).toBe(true);
  });

  it('p1-41 (cd no args) — state validates cwd is HOME', async () => {
    const { validation } = await solveAndValidate('p1-41', 'cd');
    expect(validation.passed).toBe(true);
  });

  it('p1-42 (cp letras dire/grupo/alfa) — state validates file exists', async () => {
    const { validation } = await solveAndValidate('p1-42', 'cp letras dire/grupo/alfa');
    expect(validation.passed).toBe(true);
  });

  it('p1-07 (wc) — command regex matches from grupo', async () => {
    const { validation } = await solveAndValidate('p1-07', 'wc -cl ../../numeros');
    expect(validation.passed).toBe(true);
  });

  it('p1-07 hints do not mention pipes (exercise is wc, not a pipe)', () => {
    const c = PARCIAL_1_CHALLENGES.find((x) => x.id === 'p1-07')!;
    expect(c.hints).toBeDefined();
    for (const h of c.hints!) expect(h.toLowerCase()).not.toMatch(/usá pipe|usar pipe|con pipe|\|/);
  });

  it('p1-14 hints do not mention pipes (exercise is tail, not a pipe)', () => {
    const c = PARCIAL_1_CHALLENGES.find((x) => x.id === 'p1-14')!;
    expect(c.hints).toBeDefined();
    for (const h of c.hints!) expect(h.toLowerCase()).not.toMatch(/usá pipe|usar pipe|con pipe|\|/);
  });

  it('p1-32 (sort > notaorder) — creates file in cwd with sorted content', async () => {
    const { validation } = await solveAndValidate('p1-32', 'sort -k1r ../notas > notaorder');
    expect(validation.passed).toBe(true);
    const store = useTerminalStore.getState();
    expect(store.readFile('/home/usuario/dire/notaorder')).toContain('perez 55 libre');
  });

  it('p1-56 (chmod u=rw,g=rx,o=x) — absolute symbolic multi-clause', async () => {
    const { validation } = await solveAndValidate('p1-56', 'chmod u=rw,g=rx,o=x archi100');
    expect(validation.passed).toBe(true);
    expect(useTerminalStore.getState().getNode('/home/usuario/archi100')?.permissions.mode).toBe('rw-r-x--x');
  });

  it('p1-60 (chmod u+rwx,g+r,o-x) — relative multi-clause', async () => {
    const { validation } = await solveAndValidate('p1-60', 'chmod u+rwx,g+r,o-x archi10');
    expect(validation.passed).toBe(true);
  });

  it('p1-32 hints do not suggest pipes', () => {
    const c = PARCIAL_1_CHALLENGES.find((x) => x.id === 'p1-32')!;
    expect(c.hints).toBeDefined();
    for (const h of c.hints!) expect(h.toLowerCase()).not.toMatch(/usá pipe|usar pipe|con pipe|\|/);
  });

  it('p1-08 (ls ..) — command regex matches', async () => {
    const { validation } = await solveAndValidate('p1-08', 'ls ..');
    expect(validation.passed).toBe(true);
  });

  it('p1-14 (tail -2) — command regex matches', async () => {
    const { validation } = await solveAndValidate('p1-14', 'tail -2 ../numeros');
    expect(validation.passed).toBe(true);
  });

  it('p1-27 (sort) — command regex matches', async () => {
    const { validation } = await solveAndValidate('p1-27', 'sort ../notas');
    expect(validation.passed).toBe(true);
  });

  it('p1-29 (sort -r) — command regex matches', async () => {
    const { validation } = await solveAndValidate('p1-29', 'sort -r ../notas');
    expect(validation.passed).toBe(true);
  });

  it('p1-34 (sort -k2n) — command regex matches', async () => {
    const { validation } = await solveAndValidate('p1-34', 'sort -k2n ../notas');
    expect(validation.passed).toBe(true);
  });

  it('p1-37 (pipeline count) — command regex matches', async () => {
    const { validation } = await solveAndValidate('p1-37', 'ls -l .. | grep "^..w" | wc -l');
    expect(validation.passed).toBe(true);
  });

  it('p1-15 (mv) — state validates rename', async () => {
    const { validation } = await solveAndValidate('p1-15', 'mv ../numeros ../nuevonum');
    expect(validation.passed).toBe(true);
  });

  it('wrong command fails validation', async () => {
    loadChallenge('p1-40');
    const validation = await validateCommand('echo wrong', 0);
    expect(validation.passed).toBe(false);
  });
});

describe('Parcial 3 — Exercise Integration', () => {
  it('p3 challenge loads correctly', () => {
    const ch = PARCIAL_3_CHALLENGES[0];
    expect(ch).toBeDefined();
    expect(ch.id).toBeTruthy();
    expect(ch.instruction).toBeTruthy();
  });
});

describe('Finales — Exercise Integration', () => {
  it('final challenge loads correctly', () => {
    const ch = EXAMEN_FINAL_CHALLENGES[0];
    expect(ch).toBeDefined();
    expect(ch.id).toBeTruthy();
    expect(ch.instruction).toBeTruthy();
  });

  it.each([
    ['p3-dirmenu-teoria', 'free -m muestra la memoria RAM en megabytes. used es la memoria en uso por procesos y available la disponible para nuevos procesos. mount incorpora un dispositivo al sistema de archivos con un punto de montaje, ejemplo: mount /dev/sdc1 /media/usb. rm -r borra recursivamente, rm -rf fuerza sin confirmar. chmod 755 da permisos rwxr-xr-x. El pipe conecta la salida de un comando con la entrada del siguiente, ejemplo ls | grep txt.'],
  ])('theory %s — text answer validates', async (id, solution) => {
    const { validation } = await solveAndValidate(id, solution);
    expect(validation.passed).toBe(true);
  });

  it('p3-dirmenu — script menu exercise lives in PARCIAL 3 - Shell Scripting', () => {
    const ch = loadChallenge('p3-dirmenu');
    expect(ch.category).toBe('PARCIAL 3 - Shell Scripting');
    expect(ch.instruction).not.toContain('Responder brevemente');
    expect(ch.commands).toEqual(['find', 'wc', 'cp', 'mkdir', 'tar']);
  });
});
