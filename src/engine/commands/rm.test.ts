import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';
import { confirmQueue } from '../expansion';

const HOME = '/home/usuario';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd(HOME);
  store.createFile(`${HOME}/borrable.txt`, 'x');
  confirmQueue.length = 0;
});

describe('rm', () => {
  it('elimina un archivo', () => {
    expect(executeCommand('rm borrable.txt').exitCode).toBe(0);
    expect(useTerminalStore.getState().nodeExists(`${HOME}/borrable.txt`)).toBe(false);
  });

  it('inexistente: exit 1; con -f exit 0', () => {
    const r = executeCommand('rm fantasma.txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('fantasma.txt');
    expect(executeCommand('rm -f fantasma.txt').exitCode).toBe(0);
  });

  it('directorio sin -r: exit 1 Es un directorio', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/carpeta`);
    const r = executeCommand('rm carpeta');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Es un directorio');
    expect(store.nodeExists(`${HOME}/carpeta`)).toBe(true);
  });

  it('con -r elimina el árbol completo', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/carpeta`);
    store.createFile(`${HOME}/carpeta/dentro.txt`, 'x');
    expect(executeCommand('rm -r carpeta').exitCode).toBe(0);
    expect(store.nodeExists(`${HOME}/carpeta`)).toBe(false);
  });

  it('-d elimina un directorio (vacío) sin -r', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/vacia`);
    expect(executeCommand('rm -d vacia').exitCode).toBe(0);
    expect(store.nodeExists(`${HOME}/vacia`)).toBe(false);
  });

  it('sin operando: exit 1', () => {
    const r = executeCommand('rm');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('rm: falta un operando');
  });
});

describe('rm -i (confirmación interactiva)', () => {
  it("pide confirmación y 's' elimina", () => {
    const first = executeCommand('rm -i borrable.txt');
    expect(first.exitCode).toBe(0);
    // Sin duplicar: el prompt no va al stdout (lo muestra la línea de entrada);
    // queda solo en pendingConfirm.prompts.
    expect(first.stdout).toBe('');
    expect(useTerminalStore.getState().pendingConfirm?.prompts).toEqual(["rm: eliminar 'borrable.txt'? "]);
    const ans = executeCommand('s');
    expect(ans.exitCode).toBe(0);
    expect(ans.stderr).toBe('');
    expect(useTerminalStore.getState().nodeExists(`${HOME}/borrable.txt`)).toBe(false);
  });

  it('escribir otro comando cancela la confirmación pendiente', () => {
    executeCommand('rm -i borrable.txt');
    expect(useTerminalStore.getState().pendingConfirm).not.toBeNull();
    const r = executeCommand('ls');
    expect(r.exitCode).toBe(0);
    expect(useTerminalStore.getState().pendingConfirm).toBeNull();
    expect(useTerminalStore.getState().nodeExists(`${HOME}/borrable.txt`)).toBe(true);
  });

  it("'n' conserva el archivo en silencio", () => {
    executeCommand('rm -i borrable.txt');
    const ans = executeCommand('n');
    expect(ans.exitCode).toBe(0);
    expect(useTerminalStore.getState().nodeExists(`${HOME}/borrable.txt`)).toBe(true);
  });

  it('archivo inexistente: error inmediato, sin prompt de confirmación', () => {
    const r = executeCommand('rm -i practica,txt');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain("rm: no se puede eliminar 'practica,txt': No existe el archivo o el directorio");
    expect(r.stdout).not.toContain('eliminar');
    expect(useTerminalStore.getState().pendingConfirm).toBeNull();
  });

  it('directorio sin -r: error inmediato, sin prompt', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/carpeta`);
    const r = executeCommand('rm -i carpeta');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('Es un directorio');
    expect(useTerminalStore.getState().pendingConfirm).toBeNull();
    expect(store.nodeExists(`${HOME}/carpeta`)).toBe(true);
  });

  it('mezcla existente e inexistente: prompt solo por el existente, error por el otro', () => {
    const first = executeCommand('rm -i borrable.txt fantasma.txt');
    expect(first.exitCode).toBe(0);
    expect(useTerminalStore.getState().pendingConfirm?.prompts).toEqual(["rm: eliminar 'borrable.txt'? "]);
    const ans = executeCommand('s');
    expect(ans.exitCode).toBe(1);
    expect(ans.stderr).toContain("rm: no se puede eliminar 'fantasma.txt': No existe el archivo o el directorio");
    expect(useTerminalStore.getState().nodeExists(`${HOME}/borrable.txt`)).toBe(false);
  });

  it('padre sin permiso de escritura: usuario denegado, sudo sí elimina', () => {
    const store = useTerminalStore.getState();
    store.createDir(`${HOME}/solo-lectura`);
    store.createFile(`${HOME}/solo-lectura/practica.txt`, 'x');
    const dir = store.getNode(`${HOME}/solo-lectura`);
    store.setNode(`${HOME}/solo-lectura`, {
      ...dir!,
      permissions: { owner: 'root', group: 'root', mode: 'rwxr-xr-x' },
    });
    store.setCwd(`${HOME}/solo-lectura`);

    executeCommand('rm -i practica.txt');
    const denied = executeCommand('s');
    expect(denied.exitCode).toBe(1);
    expect(denied.stderr).toContain('Permission denied');
    expect(store.nodeExists(`${HOME}/solo-lectura/practica.txt`)).toBe(true);

    executeCommand('sudo rm -i practica.txt');
    const elevated = executeCommand('y');
    expect(elevated.exitCode).toBe(0);
    expect(elevated.stderr).toBe('');
    expect(store.nodeExists(`${HOME}/solo-lectura/practica.txt`)).toBe(false);
  });

  it('sudo eleva solo durante el comando: whoami=root y usuario restaurado', () => {
    expect(executeCommand('sudo whoami').stdout).toBe('root\n');
    expect(executeCommand('whoami').stdout).toBe('usuario\n');
    expect(useTerminalStore.getState().user).toBe('usuario');
  });
});
