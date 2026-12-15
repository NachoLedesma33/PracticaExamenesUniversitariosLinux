import { describe, it, expect, beforeEach } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { findTabCompletion } from './tab-completion';
import { createVFS } from '../data/vfs-template';
import { TerminalInput } from './TerminalInput';
import { inputPromptLabel, decodePrompt } from './terminal-prompt';
import { useTerminalStore } from '../store/useTerminalStore';

const CWD = '/home/usuario';

describe('findTabCompletion (sobre el árbol VFS)', () => {
  it('completa un único match relativo', () => {
    const vfs = createVFS();
    expect(findTabCompletion('cat datos.t', vfs, CWD)).toBe('cat datos.txt ');
  });

  it('completa rutas absolutas', () => {
    const vfs = createVFS();
    expect(findTabCompletion('cat /home/usuario/datos.t', vfs, CWD)).toBe('cat /home/usuario/datos.txt ');
  });

  it('completa dentro de subdirectorios', () => {
    const vfs = createVFS();
    expect(findTabCompletion('cat documentos/not', vfs, CWD)).toBe('cat documentos/notas.txt ');
  });

  it('con varios matches completa hasta el prefijo común', () => {
    const vfs = createVFS();
    // archi10 y archi100 comparten el prefijo 'archi10'
    expect(findTabCompletion('cat archi1', vfs, CWD)).toBe('cat archi10');
  });

  it('devuelve null sin matches', () => {
    const vfs = createVFS();
    expect(findTabCompletion('cat zzzqqq', vfs, CWD)).toBeNull();
  });
});

describe('TerminalInput con confirmación -i pendiente', () => {
  beforeEach(() => {
    const store = useTerminalStore.getState();
    store.resetFS();
    store.setUser('usuario');
    store.setCwd(CWD);
  });

  function renderInput(): string {
    return renderToStaticMarkup(createElement(TerminalInput));
  }

  it('sin pendingConfirm muestra el prompt de shell (PS1 real: \\w abrevia $HOME como ~)', () => {
    const html = renderInput();
    expect(html).toContain('usuario@sopractica:~$');
  });

  it('con pendingConfirm la etiqueta es el prompt de confirmación (no el de shell)', () => {
    const label = inputPromptLabel({
      pendingConfirm: { prompts: ["rm: eliminar 'practica.txt'? "] },
      interactivePrompt: null,
      captureMode: false,
    });
    expect(label).toBe("rm: eliminar 'practica.txt'? ");
  });

  it('decodePrompt: escapes de bash (\\u \\h \\w \\W \\$ \\\\ \\t)', () => {
    const base = { user: 'usuario', hostname: 'sopractica', cwd: '/home/usuario', home: '/home/usuario' };
    expect(decodePrompt('\\u@\\h:\\w\\$ ', base)).toBe('usuario@sopractica:~$ ');
    expect(decodePrompt('\\u@\\h:\\w\\$ ', { ...base, cwd: '/home/usuario/docs' })).toBe('usuario@sopractica:~/docs$ ');
    expect(decodePrompt('\\W\\$ ', { ...base, cwd: '/home/usuario/docs' })).toBe('docs$ ');
    expect(decodePrompt('\\u@\\h:\\w\\$ ', { ...base, cwd: '/etc', user: 'root', home: '/root' })).toBe('root@sopractica:/etc# ');
    expect(decodePrompt('\\\\', base)).toBe('\\');
    expect(decodePrompt('\\t', base)).toMatch(/^\d{2}:\d{2}:\d{2}$/);
  });

  it('decodePrompt: expande $VAR y respeta un PS1 personalizado', () => {
    const base = { user: 'usuario', hostname: 'sopractica', cwd: '/tmp', home: '/home/usuario' };
    expect(decodePrompt('$USER>> ', base)).toBe('usuario>> ');
    expect(decodePrompt('${USER}@\\h ', base)).toBe('usuario@sopractica ');
    expect(decodePrompt('\\u>> ', { ...base, vars: { USER: 'otro' } })).toBe('usuario>> ');
  });

  it('prioridades: pendingConfirm > interactivePrompt > captura > shell (null)', () => {
    expect(inputPromptLabel({ pendingConfirm: null, interactivePrompt: null, captureMode: false })).toBeNull();
    expect(inputPromptLabel({ pendingConfirm: null, interactivePrompt: null, captureMode: true })).toBe('captura>');
    expect(inputPromptLabel({ pendingConfirm: null, interactivePrompt: 'Dame un texto: ', captureMode: true })).toBe('Dame un texto: ');
    expect(inputPromptLabel({ pendingConfirm: null, interactivePrompt: '', captureMode: false })).toBe('stdin>');
    expect(inputPromptLabel({
      pendingConfirm: { prompts: ["rm: eliminar 'x'? "] },
      interactivePrompt: 'otro prompt',
      captureMode: true,
    })).toBe("rm: eliminar 'x'? ");
  });
});
