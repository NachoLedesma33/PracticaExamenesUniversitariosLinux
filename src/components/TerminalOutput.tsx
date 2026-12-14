import { useEffect, useRef } from 'react';
import { useTerminalStore } from '../store/useTerminalStore';
import type { HistoryEntry } from '../store/slices/historySlice';

export function TerminalOutput({ entries }: { entries?: HistoryEntry[] }) {
  const storeHistory = useTerminalStore((s) => s.history);
  const history = entries ?? storeHistory;
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [history]);

  if (history.length === 0) {
    return (
      <div className="p-3 text-sm font-mono leading-relaxed whitespace-pre">
        <span className="text-terminal-cyan">Bienvenido al simulador de terminal Linux.</span>
        <span className="text-terminal-dim"> Escribí 'help' para ver comandos disponibles.</span>
      </div>
    );
  }

  return (
    <div className="p-3 text-sm font-mono leading-relaxed whitespace-pre">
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
          {entry.command && !entry.output && !entry.simulatedOutput && (
            <div className="text-terminal-dim">
              {entry.command.includes('>') ? '[redirigido a archivo]' : '[sin salida]'}
            </div>
          )}
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
}
