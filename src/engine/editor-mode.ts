import { parseCommand } from './parser';
import { resolvePath, dirname } from '../utils/path-utils';
import { useTerminalStore } from '../store/useTerminalStore';
import { canRead, canWrite } from './access';
import { pathErrorKind, PATH_ERROR_MESSAGES } from './path-error';

export type EditorKind = 'nano' | 'vi' | 'vim' | 'gedit';

export interface EditorDetection {
  isEditor: boolean;
  editor?: EditorKind;
  target?: string;
}

const EDITORS: EditorKind[] = ['nano', 'vi', 'vim', 'gedit'];

/** Detecta `nano|vi|vim|gedit [archivo]` igual que capture-mode detecta `cat >`. */
export function detectEditorCommand(input: string): EditorDetection {
  const parsed = parseCommand(input.trim());
  if (!parsed || !EDITORS.includes(parsed.name as EditorKind)) return { isEditor: false };
  const file = parsed.args.find((a) => !a.startsWith('+'));
  return { isEditor: true, editor: parsed.name as EditorKind, target: file };
}

export function resolveEditorTarget(cwd: string, target: string): string {
  if (target.startsWith('/')) return resolvePath('/', target);
  return resolvePath(cwd, target);
}

export function editorDisplayName(editor: EditorKind): string {
  return editor === 'vim' ? 'vim' : editor;
}

/**
 * F7: valida el destino ANTES de abrir el editor.
 * - Archivo nuevo: permitido solo si el directorio padre existe y es escribible.
 * - Existente: debe ser un archivo regular legible y escribible.
 * Devuelve la línea de error para mostrar en la terminal, o null si puede abrir.
 */
export function editorTargetError(editor: EditorKind, cwd: string, target: string): string | null {
  const store = useTerminalStore.getState();
  const resolved = resolveEditorTarget(cwd, target);
  const node = store.getNodeResolved(resolved);
  if (!node) {
    if (store.getNode(resolved)) {
      return `${editor}: ${target}: ${PATH_ERROR_MESSAGES.ENOENT}`;
    }
    const parent = store.getNodeResolved(dirname(resolved));
    if (!parent) {
      const kind = pathErrorKind(store, resolved, target) ?? 'ENOENT';
      return `${editor}: ${target}: ${PATH_ERROR_MESSAGES[kind]}`;
    }
    if (parent.type !== 'd') {
      return `${editor}: ${target}: No es un directorio`;
    }
    if (!canWrite(parent.permissions)) {
      return `${editor}: ${target}: Permission denied`;
    }
    return null;
  }
  if (node.type === 'd') {
    return `${editor}: ${target}: Es un directorio`;
  }
  if (node.type !== '-') {
    return `${editor}: ${target}: No es un archivo regular`;
  }
  if (!canRead(node.permissions)) {
    return `${editor}: ${target}: Permission denied`;
  }
  if (!canWrite(node.permissions)) {
    return `${editor}: ${target}: Permission denied`;
  }
  return null;
}
