import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CornerDownLeft } from 'lucide-react';
import { GameCanvas, GameCanvasHandle } from './components/GameCanvas';
import { GameHud } from './components/GameHud';
import { GameModals } from './components/GameModals';
import { TitleScreen } from './components/TitleScreen';
import { getStageConfig, MAX_LIVES } from './data/stages';
import { GameState, HudSnapshot, StageBannerInfo } from './types/game';
import { soundEngine } from './utils/sound';

const BEST_SCORE_KEY = 'acid_rain_best_score';

const INITIAL_HUD: HudSnapshot = {
  stage: 1,
  stageName: getStageConfig(1).name,
  stageCleared: 0,
  stageTarget: getStageConfig(1).targetWords,
  score: 0,
  combo: 0,
  maxCombo: 0,
  lives: MAX_LIVES,
  maxLives: MAX_LIVES,
  totalCleared: 0,
  totalAttempts: 0,
  totalHits: 0,
  freezeRemainingMs: 0,
  doubleScoreRemainingMs: 0,
  speedMultiplier: 1.0,
};

export default function App() {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [selectedStage, setSelectedStage] = useState<number>(1);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [isMuted, setIsMuted] = useState<boolean>(() => soundEngine.isMuted());
  const [bestScore, setBestScore] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(BEST_SCORE_KEY);
      return saved ? parseInt(saved, 10) || 0 : 0;
    } catch {
      return 0;
    }
  });
  const [isNewBest, setIsNewBest] = useState<boolean>(false);
  const [stageBanner, setStageBanner] = useState<StageBannerInfo | null>(null);
  const [inputValue, setInputValue] = useState<string>('');
  const [missFeedback, setMissFeedback] = useState<boolean>(false);

  const canvasRef = useRef<GameCanvasHandle | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const currentInputRef = useRef<string>('');
  const pendingSubmitRef = useRef<boolean>(false);
  const justClearedAtRef = useRef<number>(0);
  const bannerTimerRef = useRef<number | null>(null);
  const missTimerRef = useRef<number | null>(null);

  const saveBestScoreIfHigher = useCallback(
    (score: number) => {
      if (score > bestScore) {
        setBestScore(score);
        setIsNewBest(true);
        try {
          localStorage.setItem(BEST_SCORE_KEY, String(score));
        } catch {
          // Ignore storage failure
        }
      }
    },
    [bestScore]
  );

  const clearTypingInput = useCallback(() => {
    currentInputRef.current = '';
    setInputValue('');
    if (inputRef.current) {
      inputRef.current.value = '';
    }
    justClearedAtRef.current = performance.now();
  }, []);

  const showStageBanner = useCallback((info: StageBannerInfo) => {
    if (bannerTimerRef.current) {
      window.clearTimeout(bannerTimerRef.current);
    }
    setStageBanner(info);
    bannerTimerRef.current = window.setTimeout(() => {
      setStageBanner(null);
      bannerTimerRef.current = null;
    }, 2000);
  }, []);

  const handleStartGame = useCallback(
    (stageToStart = selectedStage) => {
      setIsNewBest(false);
      clearTypingInput();
      setMissFeedback(false);
      setGameState('PLAYING');
      canvasRef.current?.startNewGame(stageToStart);

      const cfg = getStageConfig(stageToStart);
      showStageBanner({
        stage: cfg.stage,
        stageName: cfg.name,
        difficultyLabel: cfg.difficultyLabel,
        speedMultiplier: Number((cfg.baseSpeed / 40).toFixed(1)),
      });

      window.setTimeout(() => {
        inputRef.current?.focus();
      }, 30);
    },
    [clearTypingInput, selectedStage, showStageBanner]
  );

  const handleToggleMute = useCallback(() => {
    const nextMuted = soundEngine.toggleMute();
    setIsMuted(nextMuted);
    if (gameState === 'PLAYING') {
      inputRef.current?.focus();
    }
  }, [gameState]);

  const handlePause = useCallback(() => {
    if (gameState === 'PLAYING') {
      setGameState('PAUSED');
    }
  }, [gameState]);

  const handleResume = useCallback(() => {
    if (gameState === 'PAUSED') {
      setGameState('PLAYING');
      window.setTimeout(() => {
        inputRef.current?.focus();
      }, 30);
    }
  }, [gameState]);

  const handleReturnTitle = useCallback(() => {
    clearTypingInput();
    setStageBanner(null);
    setGameState('TITLE_MENU');
  }, [clearTypingInput]);

  const handleGameOver = useCallback(
    (finalSnapshot: HudSnapshot) => {
      setHud(finalSnapshot);
      saveBestScoreIfHigher(finalSnapshot.score);
      setGameState('GAME_OVER');
    },
    [saveBestScoreIfHigher]
  );

  const handleVictory = useCallback(
    (finalSnapshot: HudSnapshot) => {
      setHud(finalSnapshot);
      saveBestScoreIfHigher(finalSnapshot.score);
      setGameState('VICTORY');
    },
    [saveBestScoreIfHigher]
  );

  const triggerWordSubmit = useCallback(
    (rawText: string) => {
      const cleaned = rawText.trim();
      clearTypingInput();
      if (!cleaned) return;

      const result = canvasRef.current?.submitWord(cleaned);
      if (result && !result.matched) {
        setMissFeedback(true);
        if (missTimerRef.current) {
          window.clearTimeout(missTimerRef.current);
        }
        missTimerRef.current = window.setTimeout(() => {
          setMissFeedback(false);
        }, 280);
      }
    },
    [clearTypingInput]
  );

  // Global keyboard shortcuts (Esc to pause/resume, Enter on Title to start, M when not typing)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (gameState === 'PLAYING') {
          e.preventDefault();
          handlePause();
        } else if (gameState === 'PAUSED') {
          e.preventDefault();
          handleResume();
        }
        return;
      }

      if (gameState === 'TITLE_MENU') {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleStartGame(selectedStage);
        } else if (e.key.toLowerCase() === 'm') {
          e.preventDefault();
          handleToggleMute();
        }
      } else if (gameState === 'PAUSED') {
        if (e.key.toLowerCase() === 'm') {
          e.preventDefault();
          handleToggleMute();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    gameState,
    handlePause,
    handleResume,
    handleStartGame,
    handleToggleMute,
    selectedStage,
  ]);

  // Refocus input when window gains focus during play
  useEffect(() => {
    const onFocus = () => {
      if (gameState === 'PLAYING') {
        inputRef.current?.focus();
      }
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [gameState]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
      if (missTimerRef.current) window.clearTimeout(missTimerRef.current);
    };
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const now = performance.now();
    let val = e.target.value;

    // Strip leftover space character right after Space-submit during IME composition
    if (now - justClearedAtRef.current < 45 && val.trim() === '') {
      e.target.value = '';
      currentInputRef.current = '';
      setInputValue('');
      return;
    }

    // If user typed a trailing space cleanly without composition, submit immediately
    if (
      val.endsWith(' ') &&
      !(e.nativeEvent as InputEvent).isComposing
    ) {
      triggerWordSubmit(val);
      return;
    }

    currentInputRef.current = val;
    setInputValue(val);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      const isComposing = e.nativeEvent.isComposing || e.keyCode === 229;
      if (isComposing) {
        // Let the browser finalize Korean IME composition before reading input value
        pendingSubmitRef.current = true;
        const targetEl = e.currentTarget;
        window.setTimeout(() => {
          if (pendingSubmitRef.current) {
            pendingSubmitRef.current = false;
            triggerWordSubmit(targetEl.value);
          }
        }, 28);
      } else {
        e.preventDefault();
        pendingSubmitRef.current = false;
        triggerWordSubmit(e.currentTarget.value);
      }
      return;
    }

    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      soundEngine.playKey();
    }
  };

  const handleCompositionEnd = (
    e: React.CompositionEvent<HTMLInputElement>
  ) => {
    const val = e.currentTarget.value;
    currentInputRef.current = val;
    setInputValue(val);

    if (pendingSubmitRef.current) {
      pendingSubmitRef.current = false;
      triggerWordSubmit(val);
    }
  };

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0B1220]">
      {/* Isolated 60fps Canvas Playfield */}
      <GameCanvas
        ref={canvasRef}
        gameState={gameState}
        currentInputRef={currentInputRef}
        onHudUpdate={setHud}
        onStageAdvance={showStageBanner}
        onGameOver={handleGameOver}
        onVictory={handleVictory}
        onPlayfieldClick={() => {
          if (gameState === 'PLAYING') {
            inputRef.current?.focus();
          }
        }}
      />

      {/* Title Screen */}
      {gameState === 'TITLE_MENU' && (
        <TitleScreen
          selectedStage={selectedStage}
          bestScore={bestScore}
          isMuted={isMuted}
          onSelectStage={setSelectedStage}
          onStartGame={() => handleStartGame(selectedStage)}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Active Playing HUD & Typing Dock */}
      {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
        <>
          <GameHud
            hud={hud}
            isMuted={isMuted}
            onPause={handlePause}
            onToggleMute={handleToggleMute}
          />

          {/* Non-blocking Stage Advance Banner */}
          {stageBanner && (
            <div className="pointer-events-none absolute inset-x-0 top-16 z-20 flex justify-center px-4">
              <div className="rounded-xl border border-sky-400/45 bg-slate-900/90 px-6 py-3 text-center shadow-xl">
                <div className="font-display text-2xl tracking-wide text-sky-300">
                  {stageBanner.stage}단계 · {stageBanner.stageName}
                </div>
                <div className="mt-0.5 text-xs text-slate-300">
                  {stageBanner.difficultyLabel} · 낙하 속도 {stageBanner.speedMultiplier.toFixed(1)}x
                </div>
              </div>
            </div>
          )}

          {/* Bottom Typing Input Dock */}
          <div className="pointer-events-none absolute inset-x-0 bottom-3.5 z-20 flex flex-col items-center px-4">
            <div className="pointer-events-auto flex w-full max-w-md items-center gap-2 rounded-xl border border-slate-600/80 bg-slate-950/92 p-1.5 shadow-xl transition-colors duration-150 focus-within:border-sky-400">
              <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={handleInputChange}
                onKeyDown={handleInputKeyDown}
                onCompositionEnd={handleCompositionEnd}
                placeholder="떨어지는 단어를 입력하세요..."
                autoFocus
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                disabled={gameState !== 'PLAYING'}
                aria-label="산성비 단어 입력창"
                className={`h-10 flex-1 bg-transparent px-3 text-base font-bold tracking-wide outline-none placeholder:font-normal placeholder:text-slate-500 ${
                  missFeedback ? 'text-rose-300' : 'text-white'
                }`}
              />
              <button
                type="button"
                onClick={() => triggerWordSubmit(inputRef.current?.value || '')}
                disabled={gameState !== 'PLAYING'}
                className="flex h-10 items-center gap-1.5 rounded-lg bg-sky-500 px-4 text-xs font-bold text-slate-950 transition-colors hover:bg-sky-400 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 whitespace-nowrap shrink-0"
              >
                <CornerDownLeft className="h-3.5 w-3.5" />
                <span>입력</span>
              </button>
            </div>
          </div>
        </>
      )}

      {/* Pause / Game Over / Victory Modals */}
      <GameModals
        gameState={gameState}
        hud={hud}
        bestScore={bestScore}
        isNewBest={isNewBest}
        onResume={handleResume}
        onRestart={() => handleStartGame(selectedStage)}
        onReturnTitle={handleReturnTitle}
      />
    </main>
  );
}
