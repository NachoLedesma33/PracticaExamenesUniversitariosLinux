import type { StateCreator } from 'zustand';

export type Theme = 'dark' | 'light';
export type PanelLayout = 'default' | 'terminal-only' | 'split';

export type EditorKind = 'nano' | 'vi' | 'vim' | 'gedit';

export interface EditorSession {
  editor: EditorKind;
  /** Ruta absoluta en el VFS. */
  path: string;
  /** Ruta tal como la escribió el usuario (para mensajes). */
  displayPath: string;
}

export interface UISlice {
  theme: Theme;
  sidebarOpen: boolean;
  challengePanelOpen: boolean;
  panelLayout: PanelLayout;
  selectedNodePath: string | null;
  editorSession: EditorSession | null;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  toggleChallengePanel: () => void;
  setPanelLayout: (layout: PanelLayout) => void;
  setSelectedNodePath: (path: string | null) => void;
  openEditor: (session: EditorSession) => void;
  closeEditor: () => void;
}

// En pantallas angostas (<lg) los paneles son overlays: arrancan cerrados para que la terminal tenga el ancho completo.
const narrowViewport =
  typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches;

export const createUISlice: StateCreator<UISlice> = (set) => ({
  theme: 'dark',
  sidebarOpen: !narrowViewport,
  challengePanelOpen: !narrowViewport,
  panelLayout: 'default',
  selectedNodePath: null,
  editorSession: null,

  setTheme: (theme: Theme) => set({ theme }),

  toggleTheme: () =>
    set((state) => ({ theme: state.theme === 'dark' ? 'light' : 'dark' })),

  toggleSidebar: () =>
    set((state) => ({ sidebarOpen: !state.sidebarOpen })),

  setSidebarOpen: (open: boolean) => set({ sidebarOpen: open }),

  toggleChallengePanel: () =>
    set((state) => ({ challengePanelOpen: !state.challengePanelOpen })),

  setPanelLayout: (layout: PanelLayout) => set({ panelLayout: layout }),

  setSelectedNodePath: (path: string | null) => set({ selectedNodePath: path }),

  openEditor: (session: EditorSession) => set({ editorSession: session }),

  closeEditor: () => set({ editorSession: null }),
});
