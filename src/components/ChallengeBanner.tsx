import { useState, useRef } from 'react';
import { useTerminalStore } from '../store/useTerminalStore';
import { validateCommand } from '../engine/validation';
import { getHint, getHintCount } from '../engine/hint-system';
import { ChevronUp, ChevronDown, Lightbulb, Check, BookOpen, Send, X } from 'lucide-react';
import { Badge } from './ui/badge';

export function ChallengeBanner() {
  const challenge = useTerminalStore((s) => s.getCurrentChallenge());
  const challengeResults = useTerminalStore((s) => s.challengeResults);
  const setLastValidation = useTerminalStore((s) => s.setLastValidation);
  const recordAttempt = useTerminalStore((s) => s.recordAttempt);
  const markChallengeCompleted = useTerminalStore((s) => s.markChallengeCompleted);
  const [collapsed, setCollapsed] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [textAnswer, setTextAnswer] = useState('');
  const [textResult, setTextResult] = useState<{ passed: boolean; reason?: string } | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Reset al cambiar de ejercicio: ajuste en render (patrón React), sin cascada de efecto.
  const [prevChallengeId, setPrevChallengeId] = useState(challenge?.id);
  if (challenge?.id !== prevChallengeId) {
    setPrevChallengeId(challenge?.id);
    setTextAnswer('');
    setTextResult(null);
  }

  if (!challenge) return null;

  const isText = challenge.validationType === 'text' || challenge.validationType === 'script';
  const isScripting = challenge.validationType === 'script' || (isText && (challenge.category.toLowerCase().includes('scripting') || challenge.category.toLowerCase().includes('finales')));
  const result = challenge.id ? challengeResults[challenge.id] : undefined;
  const completed = result?.completed;

  const attempts = result?.attempts ?? 0;
  const hintCount = getHintCount(challenge);
  const hintNumber = Math.min(attempts + 1, hintCount);
  const progressiveHint = getHint(challenge, attempts);

  const diffColor = challenge.difficulty === 'fácil' ? 'success'
    : challenge.difficulty === 'medio' ? 'warning' : 'danger';

  const handleTextSubmit = async () => {
    const answer = textAnswer.trim();
    if (!answer) return;
    const validation = await validateCommand(answer);
    setLastValidation(validation);
    recordAttempt(challenge.id, validation.passed, validation.reason);
    setTextResult({ passed: validation.passed, reason: validation.reason });
    if (validation.passed) {
      markChallengeCompleted(challenge.id);
    }
  };

  const handleTextKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (isScripting) {
      if (e.key === 'Tab') {
        e.preventDefault();
        const target = e.currentTarget;
        const start = target.selectionStart;
        const end = target.selectionEnd;
        const newValue = textAnswer.substring(0, start) + '  ' + textAnswer.substring(end);
        setTextAnswer(newValue);
        requestAnimationFrame(() => {
          target.selectionStart = start + 2;
          target.selectionEnd = start + 2;
        });
      }
    } else {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleTextSubmit();
      }
    }
  };

  return (
    <div className={`banner-border banner-bg backdrop-blur-sm ${isScripting ? 'flex-1 flex flex-col min-h-0' : ''}`}>
      <div className={`px-4 py-2.5 ${isScripting ? 'flex-1 flex flex-col min-h-0' : ''}`}>
        <div className={`flex items-start gap-3 ${isScripting ? 'flex-1 flex flex-col min-h-0' : ''}`}>
          <div className={`flex-1 min-w-0 ${isScripting ? 'flex flex-col min-h-0 overflow-y-auto' : ''}`}>
            <div className="flex items-center gap-2 mb-1">
              <BookOpen size={11} className="text-terminal-cyan shrink-0" />
              <span className="text-[10px] font-mono text-terminal-cyan uppercase tracking-wider truncate">
                {challenge.category}
              </span>
              <Badge variant={diffColor}>{challenge.difficulty}</Badge>
              {challenge.validationType === 'script' && <Badge variant="info">Script ejecutable</Badge>}
              {completed && (
                <span className="flex items-center gap-0.5 text-[10px] text-terminal-green font-mono">
                  <Check size={10} /> Completado
                </span>
              )}
            </div>
            {!collapsed && (
              <p className="text-sm banner-instruction leading-relaxed">{challenge.instruction}</p>
            )}
            {collapsed && (
              <p className="text-xs sidebar-muted truncate">{challenge.instruction}</p>
            )}
            {!collapsed && (
              <div className="mt-1.5">
                <button
                  onClick={() => setShowHint(!showHint)}
                  className="flex items-center gap-1 text-[10px] text-terminal-yellow transition-colors cursor-pointer"
                >
                  <Lightbulb size={10} />
                  {showHint ? 'Ocultar pista' : 'Ver pista'}
                  {attempts > 0 && showHint && (
                    <span className="text-[9px] sidebar-muted ml-1">({hintNumber}/{hintCount})</span>
                  )}
                </button>
                {showHint && (
                  <div className="mt-1 text-[11px] sidebar-secondary leading-relaxed bg-yellow-900/8 dark:bg-yellow-900/8 rounded px-2 py-1.5 border border-yellow-800/15 whitespace-pre-wrap font-mono">
                    <p className="mb-1.5 text-[10px] uppercase tracking-wider text-terminal-yellow">
                      {attempts > 0 ? `Pista (nivel ${hintNumber} de ${hintCount}):` : 'Pista:'}
                    </p>
                    <p className="text-[11px]">{progressiveHint}</p>
                    {challenge.solutionHint && (
                      <div className="mt-2 pt-2 border-t border-yellow-800/15">
                        <p className="text-[9px] uppercase tracking-wider text-terminal-yellow mb-0.5">Solución:</p>
                        <pre className="text-[11px] text-terminal-green whitespace-pre-wrap font-mono leading-relaxed select-text">{challenge.solutionHint}</pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
            {!collapsed && isText && !completed && (
              <div className={`${isScripting ? 'flex-1 flex flex-col min-h-0' : ''} mt-3 animate-fade-slide`}>
                <div className={`relative ${isScripting ? 'flex-1 flex flex-col min-h-0' : ''}`}>
                  <textarea
                    ref={inputRef}
                    value={textAnswer}
                    onChange={(e) => setTextAnswer(e.target.value)}
                    onKeyDown={handleTextKeyDown}
                    placeholder="Escribí tu script acá..."
                    className={`w-full textarea-bg textarea-border rounded-lg px-3 py-2 text-sm txa-fg font-mono placeholder:text-[var(--sidebar-fg-muted)] outline-none focus:border-cyan-700/50 transition-all ${
                      isScripting
                        ? 'flex-1 min-h-[200px] resize-y'
                        : 'resize-y min-h-[120px] max-h-[300px]'
                    }`}
                    rows={isScripting ? 8 : 4}
                    autoFocus
                    spellCheck={false}
                  />
                  <button
                    onClick={handleTextSubmit}
                    className={`${isScripting ? 'absolute right-2 top-2' : 'absolute right-2 bottom-2'} p-1.5 rounded-md bg-cyan-700 text-white hover:bg-cyan-800 transition-all cursor-pointer`}
                    title={isScripting ? 'Ejecutar script' : 'Enviar respuesta'}
                  >
                    <Send size={12} />
                  </button>
                </div>
                <div className="flex items-center gap-2 mt-1.5">
                  {isScripting ? (
                    <span className="text-[9px] sidebar-muted font-mono">Enter para nueva línea · Tab para indentar</span>
                  ) : (
                    <span className="text-[9px] sidebar-muted font-mono">Enter para enviar · Shift+Enter para nueva línea</span>
                  )}
                </div>
                {textResult && (
                  <div className={`mt-2 rounded-lg p-2.5 border animate-fade-slide ${
                    textResult.passed
                      ? 'bg-green-900/15 border-green-700/30'
                      : 'bg-red-900/15 border-red-700/30'
                  }`}>
                    <div className="flex items-start gap-2">
                      {textResult.passed ? (
                        <Check size={14} className="shrink-0 mt-0.5 text-terminal-green" />
                      ) : (
                        <X size={14} className="shrink-0 mt-0.5 text-terminal-red" />
                      )}
                      <div className="flex-1 min-w-0">
                        <p className={`text-xs font-mono ${textResult.passed ? 'text-terminal-green' : 'text-terminal-red'}`}>
                          {textResult.passed ? '¡Correcto! Ejercicio completado.' : (textResult.reason || 'Respuesta incorrecta.')}
                        </p>
                        {!textResult.passed && (
                          <button
                            onClick={() => setTextResult(null)}
                            className="text-[10px] sidebar-muted hover:text-[var(--sidebar-fg-secondary)] underline mt-1 cursor-pointer"
                          >
                            Reintentar
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="shrink-0 mt-0.5 sidebar-muted hover:text-[var(--sidebar-fg-secondary)] transition-colors cursor-pointer"
            title={collapsed ? 'Mostrar enunciado' : 'Colapsar enunciado'}
          >
            {collapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
          </button>
        </div>
      </div>
    </div>
  );
}
