import { useEffect, useRef, useState } from 'react';
import { Save, X } from 'lucide-react';
import { useTerminalStore } from '../store/useTerminalStore';
import { revalidateCurrentChallenge } from '../engine/validation';
import { bashCodeModeFor, tokenizeBashLine, type HighlightKind } from '../engine/highlight';

type ViMode = 'normal' | 'insert' | 'command';

const KIND_CLASS: Record<HighlightKind, string> = {
  shebang: 'text-[var(--color-terminal-red)] font-bold',
  comment: 'text-[var(--color-terminal-dim)] italic',
  string: 'text-[var(--color-terminal-yellow)]',
  variable: 'text-[var(--color-terminal-cyan)]',
  keyword: 'text-[var(--color-terminal-green)] font-bold',
  number: '',
  plain: '',
};

const codeBadge = (
  <span className="ml-2 px-1.5 py-px rounded bg-[var(--color-terminal-cyan)] text-[var(--color-terminal-bg)] font-bold">
    bash
  </span>
);

function initialContent(): string {
  const s = useTerminalStore.getState();
  const sess = s.editorSession;
  return sess ? (s.readFile(sess.path) ?? '') : '';
}

export function TextEditor() {
  const session = useTerminalStore((s) => s.editorSession);
  const closeEditor = useTerminalStore((s) => s.closeEditor);
  useTerminalStore((s) => s.vfs); // re-render al guardar archivos
  const [buffer, setBuffer] = useState<string>(initialContent);
  const [savedContent, setSavedContent] = useState<string>(initialContent);
  // Modo código (resaltado bash): arranca si el archivo abre con shebang o
  // es .sh; si el usuario tipea `#!` en la primera línea se prende en vivo
  // y queda prendido hasta cerrar el editor.
  const [codeMode] = useState<boolean>(() => {
    const st = useTerminalStore.getState();
    const s = st.editorSession;
    return s ? bashCodeModeFor(st.readFile(s.path) ?? '', s.path) : false;
  });
  const hlInnerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState('');
  const [confirmExit, setConfirmExit] = useState(false);
  const plainRef = useRef<HTMLTextAreaElement>(null);
  const viRef = useRef<HTMLDivElement>(null);
  const cutRef = useRef('');

  // Estado vi/vim
  const [cursor, setCursor] = useState(0);
  const [viMode, setViMode] = useState<ViMode>('normal');
  const [cmdline, setCmdline] = useState('');
  const undoRef = useRef<string[]>([]);
  const pendingRef = useRef('');

  const dirty = buffer !== savedContent;
  // Activo si abrió en modo código o si ahora mismo la línea 1 es un shebang
  // tipeado en vivo (derivado en render: sin efecto ni estado extra).
  const codeActive = codeMode || buffer.startsWith('#!');
  const isVi = session?.editor === 'vi' || session?.editor === 'vim';

  useEffect(() => {
    if (isVi) viRef.current?.focus();
    else plainRef.current?.focus();
  }, [isVi, session?.path]);

  if (!session) return null;

  const store = useTerminalStore.getState();
  const node = store.getNode(session.path);
  const isDir = node?.type === 'd';

  const save = (): boolean => {
    const ok = store.createFile(session.path, buffer);
    if (!ok) {
      setStatus(`No se pudo guardar "${session.displayPath}": el archivo es inmutable (chattr +i) o su directorio no existe.`);
      return false;
    }
    setSavedContent(buffer);
    setConfirmExit(false);
    setStatus(`"${session.displayPath}" guardado (${buffer.length} bytes).`);
    const ch = store.getCurrentChallenge();
    if (ch?.validationType === 'state' && !store.challengeResults[ch.id]?.completed) {
      const v = revalidateCurrentChallenge();
      if (v.passed) {
        store.setLastValidation(v);
        store.markChallengeCompleted(ch.id);
        store.addToHistory({ command: '', output: '✅ ¡Correcto! Ejercicio completado.', timestamp: Date.now(), exitCode: 0 });
      }
    }
    return true;
  };

  const tryExit = () => {
    if (dirty && !confirmExit) {
      setConfirmExit(true);
      setStatus('Cambios sin guardar: salí de nuevo para descartarlos (o guardá primero).');
      return;
    }
    closeEditor();
  };

  const headerButtons = (
    <div className="flex items-center gap-2 shrink-0">
      <button
        onClick={save}
        className="flex items-center gap-1 text-[11px] font-mono px-2 py-1 rounded bg-cyan-700 border border-cyan-700 text-white hover:bg-cyan-800 cursor-pointer"
        title="Guardar (Ctrl+S)"
      >
        <Save size={12} /> Guardar
      </button>
      <button
        onClick={tryExit}
        className="flex items-center gap-1 text-[11px] font-mono px-2 py-1 rounded bg-red-700 border border-red-700 text-white hover:bg-red-600 cursor-pointer"
        title="Salir"
      >
        <X size={12} /> Salir
      </button>
    </div>
  );

  if (isDir) {
    return (
      <div className="flex-1 min-h-0 flex flex-col bg-[var(--color-terminal-bg)]">
        <div className="flex items-center justify-between px-3 py-1.5 border-b border-[var(--term-border)] font-mono text-xs">
          <span>{session.editor} {session.displayPath}</span>
          {headerButtons}
        </div>
        <div className="flex-1 flex items-center justify-center font-mono text-sm text-[var(--color-terminal-red)] px-4 text-center">
          {session.editor}: {session.displayPath}: Es un directorio
        </div>
      </div>
    );
  }

  // ---------- nano / gedit (textarea) ----------
  const handlePlainKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const ta = e.currentTarget;
    if (e.ctrlKey && e.key.toLowerCase() === 's') { e.preventDefault(); save(); return; }
    if (e.ctrlKey && e.key.toLowerCase() === 'x') { e.preventDefault(); tryExit(); return; }
    if (session.editor !== 'nano') return;
    if (e.ctrlKey && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      const start = ta.value.lastIndexOf('\n', ta.selectionStart - 1) + 1;
      const nl = ta.value.indexOf('\n', ta.selectionStart);
      const end = nl === -1 ? ta.value.length : nl + 1;
      cutRef.current = ta.value.slice(start, end);
      setBuffer(ta.value.slice(0, start) + ta.value.slice(end));
      requestAnimationFrame(() => { ta.focus(); ta.selectionStart = ta.selectionEnd = start; });
    } else if (e.ctrlKey && e.key.toLowerCase() === 'u') {
      e.preventDefault();
      const pos = ta.selectionStart;
      setBuffer(ta.value.slice(0, pos) + cutRef.current + ta.value.slice(ta.selectionEnd));
      requestAnimationFrame(() => { ta.focus(); ta.selectionStart = ta.selectionEnd = pos + cutRef.current.length; });
    } else if (e.ctrlKey && e.key.toLowerCase() === 'a') {
      e.preventDefault();
      const start = ta.value.lastIndexOf('\n', ta.selectionStart - 1) + 1;
      ta.selectionStart = ta.selectionEnd = start;
    } else if (e.ctrlKey && e.key.toLowerCase() === 'e') {
      e.preventDefault();
      const nl = ta.value.indexOf('\n', ta.selectionStart);
      const end = nl === -1 ? ta.value.length : nl;
      ta.selectionStart = ta.selectionEnd = end;
    }
  };

  // ---------- vi / vim ----------
  const lines = buffer.split('\n');
  const lineStarts = (() => {
    const starts: number[] = [];
    let acc = 0;
    for (const l of lines) { starts.push(acc); acc += l.length + 1; }
    return starts;
  })();
  const locate = (idx: number) => {
    let line = 0;
    for (let i = 0; i < lines.length; i++) {
      if (idx <= lineStarts[i] + lines[i].length || i === lines.length - 1) { line = i; break; }
    }
    return { line, col: Math.max(0, Math.min(idx - lineStarts[line], lines[line].length)) };
  };
  const clampNormal = (idx: number) => {
    const { line, col } = locate(Math.max(0, Math.min(idx, buffer.length)));
    const maxCol = Math.max(0, lines[line].length - 1);
    return lineStarts[line] + Math.min(col, maxCol);
  };
  const clampInsert = (idx: number) => Math.max(0, Math.min(idx, buffer.length));
  const clampCursor = (idx: number) => (viMode === 'insert' ? clampInsert(idx) : clampNormal(idx));
  const pushUndo = () => {
    undoRef.current.push(buffer);
    if (undoRef.current.length > 100) undoRef.current.shift();
  };
  const mutate = (newBuf: string, newCursor: number) => {
    pushUndo();
    setBuffer(newBuf);
    setCursor(newCursor);
    setConfirmExit(false);
    setStatus('');
  };
  const moveLines = (delta: number) => {
    const { line, col } = locate(cursor);
    const target = Math.max(0, Math.min(line + delta, lines.length - 1));
    setCursor(clampCursor(lineStarts[target] + col));
  };

  const execViCommand = () => {
    const cmd = cmdline.slice(1).trim();
    setViMode('normal');
    setCmdline('');
    if (cmd === 'w') { save(); return; }
    if (cmd === 'wq') { if (save()) closeEditor(); return; }
    if (cmd === 'q') {
      if (dirty) setStatus('E37: No se guardó el archivo todavía (usá :q! para salir sin guardar).');
      else closeEditor();
      return;
    }
    if (cmd === 'q!') { closeEditor(); return; }
    if (cmd === '') return;
    setStatus(`E492: No es un comando del editor: :${cmd}`);
  };

  const handleViKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey && e.key.toLowerCase() === 's') { e.preventDefault(); save(); return; }

    if (viMode === 'command') {
      if (e.key === 'Enter') { e.preventDefault(); execViCommand(); }
      else if (e.key === 'Escape') { setViMode('normal'); setCmdline(''); }
      else if (e.key === 'Backspace') { e.preventDefault(); setCmdline((c) => (c.length > 1 ? c.slice(0, -1) : ':')); }
      else if (e.key.length === 1) { e.preventDefault(); setCmdline((c) => c + e.key); }
      return;
    }

    if (viMode === 'insert') {
      if (e.key === 'Escape') {
        e.preventDefault();
        setViMode('normal');
        const { line, col } = locate(cursor);
        if (col > 0) setCursor(cursor - 1);
        void line;
        return;
      }
      if (e.key === 'Enter') { e.preventDefault(); mutate(buffer.slice(0, cursor) + '\n' + buffer.slice(cursor), cursor + 1); return; }
      if (e.key === 'Backspace') {
        e.preventDefault();
        if (cursor > 0) mutate(buffer.slice(0, cursor - 1) + buffer.slice(cursor), cursor - 1);
        return;
      }
      if (e.key === 'Delete') {
        e.preventDefault();
        if (cursor < buffer.length) mutate(buffer.slice(0, cursor) + buffer.slice(cursor + 1), cursor);
        return;
      }
      if (e.key === 'ArrowLeft') { e.preventDefault(); setCursor(clampInsert(cursor - 1)); return; }
      if (e.key === 'ArrowRight') { e.preventDefault(); setCursor(clampInsert(cursor + 1)); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); moveLines(-1); return; }
      if (e.key === 'ArrowDown') { e.preventDefault(); moveLines(1); return; }
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        mutate(buffer.slice(0, cursor) + e.key + buffer.slice(cursor), cursor + 1);
      }
      return;
    }

    // modo normal
    const wasPendingD = pendingRef.current === 'd';
    if (e.key === 'd') {
      if (wasPendingD) {
        e.preventDefault();
        const { line } = locate(cursor);
        const start = lineStarts[line];
        const end = start + lines[line].length + (line < lines.length - 1 ? 1 : 0);
        const newBuf = lines.length === 1 ? '' : buffer.slice(0, start) + buffer.slice(end);
        mutate(newBuf, Math.min(start, Math.max(0, newBuf.length - 1)));
        pendingRef.current = '';
      } else {
        pendingRef.current = 'd';
        setStatus('d…');
      }
      return;
    }
    pendingRef.current = '';
    switch (e.key) {
      case 'Escape': setStatus(''); return;
      case 'ArrowLeft': case 'h': e.preventDefault(); setCursor(clampNormal(cursor - 1)); return;
      case 'ArrowRight': case 'l': case ' ': e.preventDefault(); setCursor(clampNormal(cursor + 1)); return;
      case 'ArrowDown': case 'j': e.preventDefault(); moveLines(1); return;
      case 'ArrowUp': case 'k': e.preventDefault(); moveLines(-1); return;
      case 'i': e.preventDefault(); setViMode('insert'); setStatus(''); return;
      case 'a': {
        e.preventDefault();
        const { line } = locate(cursor);
        setCursor(lineStarts[line] + lines[line].length);
        setViMode('insert');
        return;
      }
      case 'A': {
        e.preventDefault();
        const { line } = locate(cursor);
        setCursor(lineStarts[line] + lines[line].length);
        setViMode('insert');
        return;
      }
      case 'o': {
        e.preventDefault();
        const { line } = locate(cursor);
        const at = lineStarts[line] + lines[line].length;
        mutate(buffer.slice(0, at) + '\n' + buffer.slice(at), at + 1);
        setViMode('insert');
        return;
      }
      case 'O': {
        e.preventDefault();
        const { line } = locate(cursor);
        const at = lineStarts[line];
        mutate(buffer.slice(0, at) + '\n' + buffer.slice(at), at);
        setViMode('insert');
        return;
      }
      case 'x': {
        e.preventDefault();
        if (cursor < buffer.length && buffer[cursor] !== '\n') {
          mutate(buffer.slice(0, cursor) + buffer.slice(cursor + 1), cursor);
        }
        return;
      }
      case 'u': {
        e.preventDefault();
        const prev = undoRef.current.pop();
        if (prev !== undefined) { setBuffer(prev); setCursor((c) => Math.min(c, prev.length)); }
        return;
      }
      case ':': e.preventDefault(); setViMode('command'); setCmdline(':'); setStatus(''); return;
      default: return;
    }
  };

  // ---------- render ----------
  if (isVi) {
    const { line: curLine, col: curCol } = locate(cursor);
    return (
      <div className="flex-1 min-h-0 flex flex-col bg-[var(--color-terminal-bg)]">
        <div className="flex items-center justify-between px-3 py-1.5 border-b border-[var(--term-border)] font-mono text-xs shrink-0">
          <span className="text-[var(--color-terminal-dim)]">
            {session.editor} {session.displayPath}{dirty ? ' [+]' : ''}{codeActive && codeBadge}
          </span>
          {headerButtons}
        </div>
        <div
          ref={viRef}
          tabIndex={0}
          onKeyDown={handleViKey}
          onClick={() => viRef.current?.focus()}
          className="flex-1 min-h-0 overflow-auto outline-none px-2 py-2 font-mono text-sm leading-5 cursor-text"
        >
          {lines.map((ln, i) => {
            const isCur = i === curLine;
            const cursorSpan = (at: string) => (
              <span key="cursor" className="bg-[var(--color-terminal-cyan)] text-[var(--cursor-fg)]">{at === ' ' ? '\u00A0' : at}</span>
            );
            let content: React.ReactNode;
            if (!codeActive) {
              const before = isCur ? ln.slice(0, curCol) : ln;
              const at = isCur ? (ln[curCol] ?? ' ') : '';
              const after = isCur ? ln.slice(curCol + 1) : '';
              content = (<>{before}{isCur && cursorSpan(at)}{after}</>);
            } else if (!isCur) {
              content = tokenizeBashLine(ln, i === 0).map((s, j) => (
                <span key={j} className={KIND_CLASS[s.kind]}>{s.text}</span>
              ));
            } else {
              // Cursor dentro de un segmento: partir ese segmento en tres.
              const nodes: React.ReactNode[] = [];
              let pos = 0;
              let placed = false;
              for (const [j, s] of tokenizeBashLine(ln, i === 0).entries()) {
                const start = pos;
                const end = pos + s.text.length;
                if (!placed && curCol >= start && curCol < end) {
                  const off = curCol - start;
                  if (off > 0) nodes.push(<span key={j} className={KIND_CLASS[s.kind]}>{s.text.slice(0, off)}</span>);
                  nodes.push(cursorSpan(s.text[off] ?? ' '));
                  const rest = s.text.slice(off + 1);
                  if (rest) nodes.push(<span key={`${j}-r`} className={KIND_CLASS[s.kind]}>{rest}</span>);
                  placed = true;
                } else {
                  nodes.push(<span key={j} className={KIND_CLASS[s.kind]}>{s.text}</span>);
                }
                pos = end;
              }
              if (!placed) nodes.push(cursorSpan(' '));
              content = nodes;
            }
            return (
              <div key={i} className="flex whitespace-pre">
                <span className="w-10 shrink-0 text-right pr-3 select-none text-[var(--color-terminal-dim)]">{i + 1}</span>
                <span>{content}</span>
              </div>
            );
          })}
          {[0, 1, 2, 3].map((i) => (
            <div key={`tilde-${i}`} className="flex">
              <span className="w-10 shrink-0" />
              <span className="text-[var(--color-terminal-dim)] select-none">~</span>
            </div>
          ))}
          <div className="text-[11px] text-[var(--color-terminal-dim)] mt-2 font-mono px-10">
            Normal: i insertar · a/A fin de línea · o/O línea nueva · x borrar · dd borrar línea · u deshacer · :w guardar · :wq guardar y salir · :q salir · :q! salir sin guardar
          </div>
        </div>
        <div className="shrink-0 border-t border-[var(--term-border)] px-3 py-1 font-mono text-xs flex items-center gap-3">
          {viMode === 'insert' && <span className="text-[var(--color-terminal-green)] font-bold">-- INSERT --</span>}
          {viMode === 'command' && <span className="text-[var(--color-terminal-cyan)]">{cmdline}</span>}
          <span className="text-[var(--color-terminal-dim)]">
            "{session.displayPath}"{dirty ? ' [modificado]' : ''} línea {curLine + 1}/{lines.length}, col {curCol + 1}
          </span>
          {status && <span className="text-[var(--color-terminal-yellow)]">{status}</span>}
        </div>
      </div>
    );
  }

  const isNano = session.editor === 'nano';
  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[var(--color-terminal-bg)]">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-[var(--term-border)] font-mono text-xs shrink-0">
        <span className="text-[var(--color-terminal-dim)]">
          {isNano ? `GNU nano 7.2\t${session.displayPath}` : `gedit — ${session.displayPath}`}
          {dirty ? ' ●' : ''}{codeActive && codeBadge}
        </span>
        {headerButtons}
      </div>
      {codeActive ? (
        // Capa resaltada detrás de un textarea transparente (mismas métricas
        // de fuente/padding para que coincidan carácter a carácter); el
        // scroll se sincroniza moviendo la capa con transform.
        <div className="relative flex-1 min-h-0">
          <div
            aria-hidden="true"
            className="absolute inset-0 overflow-hidden px-3 py-2 font-mono text-sm leading-5 whitespace-pre text-[var(--color-terminal-fg)] select-none pointer-events-none"
          >
            <div ref={hlInnerRef}>
              {buffer.split('\n').map((ln, i) => (
                <div key={i}>
                  {ln === ''
                    ? '\u00A0'
                    : tokenizeBashLine(ln, i === 0).map((s, j) => (
                        <span key={j} className={KIND_CLASS[s.kind]}>{s.text}</span>
                      ))}
                </div>
              ))}
            </div>
          </div>
          <textarea
            ref={plainRef}
            value={buffer}
            onChange={(e) => { setBuffer(e.target.value); setConfirmExit(false); }}
            onKeyDown={handlePlainKey}
            onScroll={(e) => {
              const inner = hlInnerRef.current;
              if (inner) inner.style.transform = `translate(${-e.currentTarget.scrollLeft}px, ${-e.currentTarget.scrollTop}px)`;
            }}
            spellCheck={false}
            autoComplete="off"
            wrap="off"
            className="absolute inset-0 w-full h-full resize-none bg-transparent outline-none px-3 py-2 font-mono text-sm leading-5 whitespace-pre overflow-auto text-transparent caret-[var(--color-terminal-cyan)]"
            placeholder={isNano ? '' : 'Escribí el contenido del archivo…'}
          />
        </div>
      ) : (
        <textarea
          ref={plainRef}
          value={buffer}
          onChange={(e) => { setBuffer(e.target.value); setConfirmExit(false); }}
          onKeyDown={handlePlainKey}
          spellCheck={false}
          autoComplete="off"
          className="flex-1 min-h-0 w-full resize-none bg-transparent outline-none px-3 py-2 font-mono text-sm leading-5 text-[var(--color-terminal-fg)] caret-[var(--color-terminal-cyan)]"
          placeholder={isNano ? '' : 'Escribí el contenido del archivo…'}
        />
      )}
      <div className="shrink-0 border-t border-[var(--term-border)] px-3 py-1 font-mono text-[11px] text-[var(--color-terminal-dim)] flex items-center gap-3 flex-wrap">
        {isNano ? (
          <span>^G Ayuda · ^O Guardar · ^X Salir · ^K Cortar línea · ^U Pegar · ^A Inicio · ^E Fin</span>
        ) : (
          <span>Ctrl+S guardar · Ctrl+X salir</span>
        )}
        {codeActive && <span className="text-[var(--color-terminal-cyan)] font-bold">bash</span>}
        <span>{buffer.split('\n').length} líneas · {buffer.length} bytes</span>
        {status && <span className="text-[var(--color-terminal-yellow)]">{status}</span>}
      </div>
    </div>
  );
}
