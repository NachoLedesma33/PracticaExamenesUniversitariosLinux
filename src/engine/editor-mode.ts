import { parseCommand } from './parser';
import { resolvePath } from '../utils/path-utils';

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
