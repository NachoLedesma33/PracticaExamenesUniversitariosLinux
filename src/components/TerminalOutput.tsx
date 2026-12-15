import { useEffect, useRef } from 'react';
import { useTerminalStore } from '../store/useTerminalStore';
import type { HistoryEntry } from '../store/slices/historySlice';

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
            <div className={entry.exitCode !== 0 ? 'text-terminal-red' : 'text-terminal-fg'} style={{ whiteSpace: 'pre-wrap' }}>{entry.output}</div>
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
