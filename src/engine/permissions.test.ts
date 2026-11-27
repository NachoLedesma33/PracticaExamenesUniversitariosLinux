import { describe, it, expect } from 'vitest';
import type { VFSPermissions } from '../types';
import { canRead, canWrite, canExecute } from '../utils/permissions';

function perms(mode: string): VFSPermissions {
  return { owner: 'usuario', group: 'usuarios', mode };
}

describe('permissions', () => {
  it('owner bits take precedence for read', () => {
    expect(canRead(perms('-r-r--r--'), 'usuario')).toBe(false);
    expect(canRead(perms('-r-r--r--'), 'otro')).toBe(true);
  });

  it('owner bits take precedence for write', () => {
    expect(canWrite(perms('r--rwxrwx'), 'usuario')).toBe(false);
    expect(canWrite(perms('r--rwxrwx'), 'otro')).toBe(true);
  });

  it('owner bits take precedence for execute', () => {
    expect(canExecute(perms('rw-r-xr-x'), 'usuario')).toBe(false);
    expect(canExecute(perms('rw-r-xr-x'), 'otro')).toBe(true);
  });
});
