export type FileType = 'd' | '-' | 'l' | 'b' | 'c' | 'p' | 's';

export interface VFSPermissions {
  owner: string;
  group: string;
  mode: string;
}

export interface VFSNode {
  name: string;
  type: FileType;
  permissions: VFSPermissions;
  inode: number;
  content?: string;
  children?: Record<string, VFSNode>;
  /** epoch ms */
  mtime?: number;
  /** epoch ms */
  atime?: number;
  /** epoch ms */
  ctime?: number;
  /** destino absoluto si type === 'l' */
  linkTarget?: string;
  /** atributos extendidos (chattr): 'i' inmutable, 'a' solo-append */
  attributes?: string[];
}

export type VFS = Record<string, VFSNode>;
