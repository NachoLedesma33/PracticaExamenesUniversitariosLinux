import { useState, useRef, useCallback, useEffect } from 'react';
import { useTerminalStore } from '../store/useTerminalStore';
import { executeCommand, getScriptFileForCommand, scriptFileError } from '../engine/executor';
import { createInteractiveSession, interactiveStep, interactiveAbort, type InteractiveSession } from '../engine/interactive-session';
import { detectEditorCommand, resolveEditorTarget, editorTargetError } from '../engine/editor-mode';
import { validateCommand } from '../engine/validation';
import { detectCaptureCommand, resolveCaptureTarget, buildCaptureHistoryEntry, shouldValidateAfterCapture, buildCaptureValidationCommand } from '../engine/capture-mode';
import { BookOpen } from 'lucide-react';
import { helpTextFor } from '../engine/commands/man';
import { findTabCompletion, getAllVfsPaths } from './tab-completion';
import { inputPromptLabel, decodePrompt } from './terminal-prompt';

export function TerminalInput() {
  const [input, setInput] = useState('');
  const [captureMode, setCaptureMode] = useState(false);
  const [captureBuffer, setCaptureBuffer] = useState('');
  const [captureTarget, setCaptureTarget] = useState('');
  const [tabSuggestions, setTabSuggestions] = useState<string[] | null>(null);
  const [interactivePrompt, setInteractivePrompt] = useState<string | null>(null);
  const interactiveRef = useRef<InteractiveSession | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const addToHistory = useTerminalStore((s) => s.addToHistory);
  const getPrevious = useTerminalStore((s) => s.getPrevious);
  const getNext = useTerminalStore((s) => s.getNext);
  const cwd = useTerminalStore((s) => s.cwd);
  const user = useTerminalStore((s) => s.user);
  const hostname = useTerminalStore((s) => s.hostname);
  const clearHistory = useTerminalStore((s) => s.clearHistory);
  const resetFS = useTerminalStore((s) => s.resetFS);
  const createFile = useTerminalStore((s) => s.createFile);
  const setLastValidation = useTerminalStore((s) => s.setLastValidation);
  const recordAttempt = useTerminalStore((s) => s.recordAttempt);
  const markChallengeCompleted = useTerminalStore((s) => s.markChallengeCompleted);
  const getCurrentChallenge = useTerminalStore((s) => s.getCurrentChallenge);
  const openEditor = useTerminalStore((s) => s.openEditor);
  const closeEditor = useTerminalStore((s) => s.closeEditor);
  const vfs = useTerminalStore((s) => s.vfs);
  const pendingConfirm = useTerminalStore((s) => s.pendingConfirm);
  const shellVars = useTerminalStore((s) => s.shellVars);
  const pendingInput = useTerminalStore((s) => s.pendingInput);
  const setPendingInput = useTerminalStore((s) => s.setPendingInput);
  const currentChallengeId = useTerminalStore((s) => s.currentChallengeId);

  // Reset de estado local al cambiar de ejercicio: ajuste en render (patrón React), sin cascada de efecto.
  const [prevChallengeId, setPrevChallengeId] = useState(currentChallengeId);
  if (currentChallengeId !== prevChallengeId) {
    setPrevChallengeId(currentChallengeId);
    setInput('');
    setCaptureMode(false);
    setCaptureBuffer('');
    setCaptureTarget('');
    setTabSuggestions(null);
    setInteractivePrompt(null);
  }

  useEffect(() => {
    interactiveRef.current = null;
    closeEditor();
  }, [currentChallengeId, closeEditor]);

  useEffect(() => {
    if (pendingInput !== null) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- consume estado externo del store; el foco necesita el commit
      setInput(pendingInput);
      setPendingInput(null);
      inputRef.current?.focus();
    }
  }, [pendingInput, setPendingInput]);

  useEffect(() => {
    inputRef.current?.focus();
  }, [captureMode, interactivePrompt]);

  const applyInteractiveStep = useCallback(async (finishInput = false) => {
    const sess = interactiveRef.current;
    if (!sess) return;
    const step = interactiveStep(sess, { finishInput });
    addToHistory({
      command: step.first ? sess.command : '',
      output: step.delta,
      timestamp: Date.now(),
      exitCode: step.finished ? step.exitCode : 0,
    });
    if (step.paused) {
      setInteractivePrompt(step.pausedPrompt);
      return;
    }
    interactiveRef.current = null;
    setInteractivePrompt(null);
    setInput('');
    const currentChallenge = getCurrentChallenge();
    if (currentChallenge && currentChallenge.validationType !== 'text' && currentChallenge.validationType !== 'script' && !useTerminalStore.getState().challengeResults[currentChallenge.id]?.completed) {
      const validation = await validateCommand(sess.command, step.exitCode);
      if (!validation.ignored) {
        setLastValidation(validation);
        recordAttempt(currentChallenge.id, validation.passed, validation.reason);
        if (validation.passed) {
          markChallengeCompleted(currentChallenge.id);
          addToHistory({ command: '', output: '✅ ¡Correcto! Ejercicio completado.', timestamp: Date.now(), exitCode: 0 });
        }
      }
    }
  }, [addToHistory, getCurrentChallenge, setLastValidation, recordAttempt, markChallengeCompleted]);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();

    if (captureMode) {
      setCaptureBuffer((prev) => prev + input + '\n');
      setInput('');
      return;
    }

    if (interactiveRef.current) {
      interactiveRef.current.inputs.push(input);
      setInput('');
      void applyInteractiveStep(false);
      return;
    }

    // Respuesta a un prompt -i (rm/cp/mv): se re-ejecuta el comando original
    // vía la rama pendingConfirm del executor y la respuesta queda en el
    // historial pegada a su prompt, sin pasar por la validación de comandos.
    if (pendingConfirm) {
      const answer = input.trim();
      if (/^(s|y|n|sí|si|no|yes)(\.)?$/i.test(answer)) {
        const result = executeCommand(answer);
        const out = (result.stdout + result.stderr).trim();
        // El scrollback muestra prompt + respuesta en una sola línea, como
        // una terminal real: "rm: eliminar 'x'? s".
        const promptText = pendingConfirm.prompts.join(' ');
        const answered = `${promptText}${answer}`;
        addToHistory({
          command: '',
          output: out ? `${answered}\n${out}` : answered,
          timestamp: Date.now(),
          exitCode: result.exitCode,
        });
        setInput('');
        setTabSuggestions(null);
        return;
      }
      // No es una respuesta: sigue el flujo normal (el executor cancela el pending).
    }

    const cmd = input.trim();
    if (!cmd) return;

    const helpOutput = helpTextFor(cmd);
    if (helpOutput !== null) {
      addToHistory({
        command: cmd,
        output: helpOutput,
        timestamp: Date.now(),
        exitCode: 0,
      });
      setInput('');
      return;
    }

    if (cmd === 'reset') {
      clearHistory();
      setInput('');
      return;
    }

    if (cmd === 'resetfs') {
      resetFS();
      addToHistory({
        command: cmd,
        output: 'Sistema de archivos restaurado a valores iniciales.',
        timestamp: Date.now(),
        exitCode: 0,
      });
      setInput('');
      return;
    }

    const challenge = getCurrentChallenge();

    if (challenge && (challenge.validationType === 'text' || challenge.validationType === 'script')) {
      addToHistory({
        command: cmd,
        output: '',
        timestamp: Date.now(),
        exitCode: 0,
      });
      const store = useTerminalStore.getState();
      const prevResult = store.challengeResults[challenge.id];
      if (!prevResult?.completed) {
        const validation = await validateCommand(cmd);
        setLastValidation(validation);
        recordAttempt(challenge.id, validation.passed, validation.reason);
        if (validation.passed) {
          markChallengeCompleted(challenge.id);
          addToHistory({
            command: '',
            output: '✅ ¡Correcto! Ejercicio completado.',
            timestamp: Date.now(),
            exitCode: 0,
          });
        }
      }
      setInput('');
      return;
    }

    const capture = detectCaptureCommand(cmd);
    if (capture.isCapture && capture.target) {
      setCaptureTarget(capture.target);
      setCaptureBuffer('');
      setCaptureMode(true);
      addToHistory({
        command: cmd,
        output: 'Modo captura activado. Escribí el contenido línea por línea.\nPresioná Ctrl+D para finalizar y guardar.\n',
        timestamp: Date.now(),
        exitCode: 0,
      });
      setInput('');
      return;
    }

    const editorCmd = detectEditorCommand(cmd);
    if (editorCmd.isEditor && editorCmd.editor) {
      if (!editorCmd.target) {
        addToHistory({
          command: cmd,
          output: `${editorCmd.editor}: falta el archivo\nUso: ${editorCmd.editor} <archivo>`,
          timestamp: Date.now(),
          exitCode: 1,
        });
        setInput('');
        return;
      }
      // F7: validar el destino antes de abrir (directorio, sin lectura/escritura, padre inexistente).
      const targetErr = editorTargetError(editorCmd.editor, cwd, editorCmd.target);
      if (targetErr) {
        addToHistory({ command: cmd, output: targetErr + '\n', timestamp: Date.now(), exitCode: 1 });
        setInput('');
        return;
      }
      addToHistory({ command: cmd, output: '', timestamp: Date.now(), exitCode: 0 });
      openEditor({
        editor: editorCmd.editor,
        path: resolveEditorTarget(cwd, editorCmd.target),
        displayPath: editorCmd.target,
      });
      setInput('');
      return;
    }

    const scriptFile = getScriptFileForCommand(cmd);
    if (scriptFile && /\bread\b/.test(scriptFile.content ?? '')) {
      const directErr = scriptFileError(scriptFile);
      if (directErr) {
        addToHistory({ command: cmd, output: directErr.stderr, timestamp: Date.now(), exitCode: directErr.exitCode });
        setInput('');
        return;
      }
      // Ejecución interactiva: primer paso muestra la salida hasta el primer read.
      interactiveRef.current = createInteractiveSession(cmd, scriptFile.scriptPathArg, scriptFile.content ?? '', scriptFile.args);
      setInput('');
      void applyInteractiveStep(false);
      return;
    }

    const result = executeCommand(cmd, { color: true });

    if (cmd === 'clear') {
      clearHistory();
    } else {
      const output = result.stdout + result.stderr;
      addToHistory({
        command: cmd,
        output,
        timestamp: Date.now(),
        exitCode: result.exitCode,
        simulatedOutput: result.simulatedOutput,
      });

      const currentChallenge = getCurrentChallenge();
      if (currentChallenge && currentChallenge.validationType !== 'text') {
        const store = useTerminalStore.getState();
        const prevResult = store.challengeResults[currentChallenge.id];
        if (!prevResult?.completed) {
          const validation = await validateCommand(cmd, result.exitCode);
          if (validation.ignored) {
            setInput('');
            setTabSuggestions(null);
            return;
          }
          setLastValidation(validation);
          recordAttempt(currentChallenge.id, validation.passed, validation.reason);

          if (validation.passed) {
            markChallengeCompleted(currentChallenge.id);
            addToHistory({
              command: '',
              output: '✅ ¡Correcto! Ejercicio completado.',
              timestamp: Date.now(),
              exitCode: 0,
            });
          }
        }
      }
    }

    setInput('');
    setTabSuggestions(null);
  }, [input, captureMode, captureBuffer, captureTarget, applyInteractiveStep, pendingConfirm, cwd, openEditor, addToHistory, clearHistory, resetFS, createFile, setLastValidation, recordAttempt, markChallengeCompleted, getCurrentChallenge]);

  const handleKeyDown = useCallback(async (e: React.KeyboardEvent) => {
    if (interactiveRef.current) {
      if (e.ctrlKey && e.key === 'd') {
        // Ctrl+D: cerrar la entrada (EOF) — incluye la línea en curso sin Enter.
        e.preventDefault();
        const sess = interactiveRef.current;
        if (input) {
          sess.inputs.push(input);
          setInput('');
        }
        void applyInteractiveStep(true);
        return;
      }
      if (e.ctrlKey && e.key === 'c') {
        e.preventDefault();
        const sess = interactiveRef.current;
        interactiveAbort(sess);
        interactiveRef.current = null;
        setInteractivePrompt(null);
        setInput('');
        addToHistory({ command: '', output: '(ejecución cancelada con Ctrl+C — cambios descartados)', timestamp: Date.now(), exitCode: 130 });
        return;
      }
      if (e.key === 'Enter') return;
      return;
    }

    if (captureMode) {
      if (e.ctrlKey && e.key === 'd') {
        e.preventDefault();
        const resolvedTarget = resolveCaptureTarget(cwd, captureTarget);

        // Incluir la línea en curso aunque todavía no se haya presionado Enter.
        const text = captureBuffer + (input ? input + '\n' : '');
        createFile(resolvedTarget, text);
        const historyEntry = buildCaptureHistoryEntry(captureTarget, text);
        addToHistory({
          command: historyEntry.command,
          output: historyEntry.output,
          timestamp: Date.now(),
          exitCode: 0,
        });

        const currentChallenge = getCurrentChallenge();
        if (currentChallenge && shouldValidateAfterCapture(currentChallenge, false)) {
          const store = useTerminalStore.getState();
          const prevResult = store.challengeResults[currentChallenge.id];
          if (!prevResult?.completed) {
            const validation = await validateCommand(buildCaptureValidationCommand(captureTarget), 0);
            if (!validation.ignored) {
              setLastValidation(validation);
              recordAttempt(currentChallenge.id, validation.passed, validation.reason);

              if (validation.passed) {
                markChallengeCompleted(currentChallenge.id);
                addToHistory({
                  command: '',
                  output: '✅ ¡Correcto! Ejercicio completado.',
                  timestamp: Date.now(),
                  exitCode: 0,
                });
              }
            }
          }
        }

        setCaptureMode(false);
        setCaptureBuffer('');
        setCaptureTarget('');
        setInput('');
        return;
      }
      if (e.key === 'Enter') return;
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = getPrevious();
      if (prev !== null) setInput(prev);
      setTabSuggestions(null);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = getNext();
      if (next !== null) setInput(next);
      else setInput('');
      setTabSuggestions(null);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const completion = findTabCompletion(input, vfs, cwd);
      if (completion) {
        setInput(completion);
        setTabSuggestions(null);
      } else {
        const parts = input.split(/\s+/);
        const last = parts[parts.length - 1];
        if (last) {
          const isAbsolute = last.startsWith('/');
          const searchBase = isAbsolute ? last : (cwd.endsWith('/') ? cwd + last : cwd + '/' + last);
          const matches = getAllVfsPaths(vfs, searchBase);
          if (matches.length > 1) {
            setTabSuggestions(matches.map(m => isAbsolute ? m : m.slice(cwd.length).replace(/^\//, '')));
          }
        }
      }
    } else {
      setTabSuggestions(null);
    }
  }, [getPrevious, getNext, captureMode, captureBuffer, captureTarget, applyInteractiveStep, cwd, createFile, addToHistory, input, vfs, getCurrentChallenge, setLastValidation, recordAttempt, markChallengeCompleted]);

  const promptLabel = inputPromptLabel({ pendingConfirm, interactivePrompt, captureMode });
  const currentChallenge = useTerminalStore((s) => s.getCurrentChallenge());
  const challengeResults = useTerminalStore((s) => s.challengeResults);
  const isTextExercise = currentChallenge?.validationType === 'text' && !(currentChallenge.id ? challengeResults[currentChallenge.id]?.completed : false);

  if (isTextExercise) {
    return (
      <div className="border-b border-[var(--term-border)] bg-[var(--color-terminal-bg)]/90 backdrop-blur-sm px-4 py-3">
        <div className="flex items-center gap-2 text-[var(--color-terminal-dim)] text-xs font-mono">
          <BookOpen size={12} />
          <span>Ejercicio teórico — respondé en el panel de arriba</span>
        </div>
      </div>
    );
  }

  return (
    <div className="border-b border-[var(--term-border)] bg-[var(--color-terminal-bg)]/90 backdrop-blur-sm px-4 py-3">
      {tabSuggestions && tabSuggestions.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1 animate-fade-slide">
          {tabSuggestions.slice(0, 12).map((s, i) => (
            <span key={i} className="text-[10px] font-mono text-[var(--sidebar-fg)] bg-cyan-600/20 px-1.5 py-0.5 rounded border border-cyan-600/40">
              {s.endsWith('/') ? s : s}
            </span>
          ))}
          {tabSuggestions.length > 12 && (
            <span className="text-[10px] font-mono text-[var(--color-terminal-dim)]">+{tabSuggestions.length - 12} más</span>
          )}
        </div>
      )}
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        {promptLabel !== null ? (
          <>
            <span className="text-[var(--color-terminal-yellow)] shrink-0 max-w-[45%] truncate text-sm font-mono font-bold">{promptLabel}</span>
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              className="flex-1 min-w-0 bg-transparent border-none outline-none text-[var(--color-terminal-green)] font-mono text-sm caret-[var(--color-terminal-cyan)] placeholder:text-[var(--color-terminal-dim)]"
              placeholder={pendingConfirm !== null ? 'Escribí s/y para confirmar · n para cancelar · Enter' : interactivePrompt !== null ? 'Escribí la respuesta y Enter · Ctrl+D termina · Ctrl+C cancela' : 'Escribí el contenido... (Ctrl+D para guardar)'}
              autoFocus
              spellCheck={false}
              autoComplete="off"
            />
            <span className="text-[10px] text-[var(--color-terminal-dim)] font-mono shrink-0">{pendingConfirm !== null ? 'Enter → responder' : interactivePrompt !== null ? 'Ctrl+D → terminar · Ctrl+C → cancelar' : 'Ctrl+D → guardar'}</span>
          </>
        ) : (
          <>
            <span className="text-[var(--color-terminal-green)] min-w-0 max-w-[45%] truncate text-sm font-mono">{decodePrompt(shellVars?.PS1 ?? '\\u@\\h:\\w\\$ ', {
              user,
              hostname,
              cwd,
              home: shellVars?.HOME ?? (user === 'root' ? '/root' : `/home/${user}`),
              vars: shellVars ?? undefined,
            })}</span>
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              className="flex-1 min-w-0 bg-transparent border-none outline-none text-[var(--color-terminal-fg)] font-mono text-sm caret-[var(--color-terminal-cyan)] placeholder:text-[var(--color-terminal-dim)]"
              placeholder=""
              autoFocus
              spellCheck={false}
              autoComplete="off"
            />
          </>
        )}
      </form>
    </div>
  );
}
