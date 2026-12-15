import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { useTerminalStore } from '../store/useTerminalStore';
import type { HistoryEntry } from '../store/slices/historySlice';
import { parseAnsi } from '../utils/ansi';

/** Pinta el texto interpretando secuencias SGR (`ls`/`grep --color`...). */
function renderAnsi(text: string): ReactNode {
  const segments = parseAnsi(text);
  if (segments.length === 1 && !segments[0]!.bold && !segments[0]!.fg && !segments[0]!.bg && !segments[0]!.italic && !segments[0]!.underline) {
    return text;
  }
  return segments.map((seg, i) => {
    const style: CSSProperties = {};
    if (seg.fg) style.color = seg.fg;
    if (seg.bg) style.backgroundColor = seg.bg;
    if (seg.bold) style.fontWeight = 700;
    if (seg.italic) style.fontStyle = 'italic';
    if (seg.underline) style.textDecoration = 'underline';
    return (
      <span key={i} style={style}>
        {seg.text}
      </span>
    );
  });
}

export function TerminalOutput({ entries }: { entries?: HistoryEntry[] }) {
  const storeHistory = useTerminalStore((s) => s.history);
  const history = entries ?? storeHistory;
  const containerRef = useRef<HTMLDivElement>(null);

  // Scroll solo vertical del propio contenedor: scrollIntoView propagaba scroll horizontal a los ancestros en pantallas angostas.
  useEffect(() => {
    const el = containerRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [history]);

  if (history.length === 0) {
    return (
      <div ref={containerRef} className="p-3 text-sm font-mono leading-relaxed whitespace-pre-wrap h-full overflow-y-auto">
        <span className="text-terminal-cyan">Bienvenido al simulador de terminal Linux.</span>
        <span className="text-terminal-dim"> Escribí 'help' para ver comandos disponibles.</span>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="p-3 text-sm font-mono leading-relaxed whitespace-pre-wrap h-full overflow-y-auto">
      {history.map((entry, i) => (
        <div key={i}>
          {entry.command && (
            <div>
              <span className="text-terminal-green">$ </span><span className="text-terminal-fg">{entry.command}</span>
            </div>
          )}
          {entry.output && (
            <div className={entry.exitCode !== 0 ? 'text-terminal-red' : 'text-terminal-fg'} style={{ whiteSpace: 'pre-wrap' }}>{renderAnsi(entry.output)}</div>
          )}
          {entry.simulatedOutput && (
            <div className="text-terminal-yellow" style={{ whiteSpace: 'pre-wrap' }}>{entry.simulatedOutput}</div>
          )}
          {entry.command && !entry.output && !entry.simulatedOutput && !(history[i + 1] && history[i + 1].command === '') && (
            <div className="text-terminal-dim">
              {entry.command.includes('>') ? '[redirigido a archivo]' : '[sin salida]'}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
