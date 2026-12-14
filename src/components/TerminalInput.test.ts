import { describe, it, expect } from 'vitest';
import { findTabCompletion } from './tab-completion';
import { createVFS } from '../data/vfs-template';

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
