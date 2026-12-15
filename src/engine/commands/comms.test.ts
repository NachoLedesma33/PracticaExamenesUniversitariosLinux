import { describe, it, expect, beforeEach } from 'vitest';
import { executeCommand } from '../executor';
import { useTerminalStore } from '../../store/useTerminalStore';

beforeEach(() => {
  const store = useTerminalStore.getState();
  store.resetFS();
  store.setUser('usuario');
  store.setCwd('/home/usuario');
});

describe('wall/rwall', () => {
  it('wall registra el mensaje en el log de mensajes', () => {
    const r = executeCommand('wall hola a todos');
    expect(r.exitCode).toBe(0);
    expect(useTerminalStore.getState().messagesLog).toContain('wall: hola a todos');
  });

  it('rwall registra con su prefijo', () => {
    expect(executeCommand('rwall mensaje remoto').exitCode).toBe(0);
    expect(useTerminalStore.getState().messagesLog).toContain('rwall: mensaje remoto');
  });

  it('sin mensaje: exit 1', () => {
    expect(executeCommand('wall').exitCode).toBe(1);
    expect(executeCommand('wall').stderr).toContain('falta el mensaje');
    expect(executeCommand('rwall').exitCode).toBe(1);
  });
});

describe('write/mesg', () => {
  it('write a un usuario conectado deja el mensaje en su buzón', () => {
    const r = executeCommand('write alumno20 hola alumno');
    expect(r.exitCode).toBe(0);
    const s = useTerminalStore.getState();
    expect(s.mailboxes?.alumno20).toContain('hola alumno');
    expect(s.messagesLog).toContain('write:alumno20: hola alumno');
  });

  it('write a un usuario no conectado: exit 1, no crea buzón fantasma', () => {
    const r = executeCommand('write fantasma123 hola');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('no está conectado');
    expect(useTerminalStore.getState().mailboxes?.fantasma123).toBeUndefined();
  });

  it('mesg n bloquea los write entrantes; mesg y los rehabilita', () => {
    expect(executeCommand('mesg').stdout).toBe('is y\n');
    expect(executeCommand('mesg n').exitCode).toBe(0);
    expect(executeCommand('mesg').stdout).toBe('is n\n');
    const blocked = executeCommand('write alumno20 hola');
    expect(blocked.exitCode).toBe(1);
    expect(blocked.stderr).toContain('deshabilitado los mensajes');
    expect(executeCommand('mesg y').exitCode).toBe(0);
    expect(executeCommand('write alumno20 hola').exitCode).toBe(0);
  });

  it('mesg con argumento inválido: uso exit 1', () => {
    const r = executeCommand('mesg quizas');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('uso: mesg');
  });

  it('write sin usuario o sin mensaje: exit 1', () => {
    expect(executeCommand('write').exitCode).toBe(1);
    expect(executeCommand('write').stderr).toContain('falta el usuario destino');
    expect(executeCommand('write alumno20').exitCode).toBe(1);
    expect(executeCommand('write alumno20').stderr).toContain('falta el mensaje');
  });
});

describe('mail', () => {
  it('mail -s asunto destino cuerpo crea la entrada en el buzón', () => {
    const r = executeCommand('mail -s Saludo alumno20 cuerpo del mensaje');
    expect(r.exitCode).toBe(0);
    const box = useTerminalStore.getState().mailboxes?.alumno20 ?? '';
    expect(box).toContain('Subject: Saludo');
    expect(box).toContain('cuerpo del mensaje');
  });

  it('sin destinatario: exit 1', () => {
    const r = executeCommand('mail');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toContain('falta el destinatario');
  });
});
