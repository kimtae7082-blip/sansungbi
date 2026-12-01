import React from 'react';
import { Home, Play, RotateCcw, Trophy } from 'lucide-react';
import { GameState, HudSnapshot } from '../types/game';

interface GameModalsProps {
  gameState: GameState;
  hud: HudSnapshot;
  bestScore: number;
  isNewBest: boolean;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
}

export const GameModals: React.FC<GameModalsProps> = ({
  gameState,
  hud,
  bestScore,
  isNewBest,
  onResume,
  onRestart,
  onReturnTitle,
}) => {
  if (gameState !== 'PAUSED' && gameState !== 'GAME_OVER' && gameState !== 'VICTORY') {
    return null;
  }

  const accuracy =
    hud.totalAttempts > 0
      ? Math.round((hud.totalHits / hud.totalAttempts) * 100)
      : 100;

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-700/70 bg-slate-900 p-6 text-center shadow-2xl">
        {gameState === 'PAUSED' && (
          <>
            <h2 className="font-display text-3xl tracking-wide text-white">
              일시정지
            </h2>
            <p className="mt-1.5 text-sm text-slate-300">
              {hud.stage}단계 · {hud.stageName} 진행 중 ({hud.stageCleared}/{hud.stageTarget})
            </p>
          </>
        )}

        {gameState === 'GAME_OVER' && (
          <>
            <h2 className="font-display text-3xl tracking-wide text-rose-300">
              게임 종료
            </h2>
            <p className="mt-1.5 text-sm text-slate-300">
              산성비가 수위를 넘어섰습니다. {hud.stage}단계까지 도달했습니다.
            </p>
          </>
        )}

        {gameState === 'VICTORY' && (
          <>
            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/15 text-amber-300">
              <Trophy className="h-6 w-6" />
            </div>
            <h2 className="font-display text-3xl tracking-wide text-amber-300">
              10단계 전체 클리어!
            </h2>
            <p className="mt-1.5 text-sm text-slate-200">
              태풍 단계까지 모든 산성비를 완벽하게 막아냈습니다.
            </p>
          </>
        )}

        {/* Score & Stats Summary */}
        <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-left">
          <div>
            <div className="text-xs text-slate-400">
              {gameState === 'PAUSED' ? '현재 점수' : '최종 점수'}
            </div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="font-mono-tabular text-xl font-bold text-sky-300">
                {hud.score.toLocaleString()}
              </span>
              {isNewBest && gameState !== 'PAUSED' && (
                <span className="text-xs font-bold text-amber-300">신기록</span>
              )}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-400">최고 기록</div>
            <div className="mt-0.5 font-mono-tabular text-xl font-bold text-slate-200">
              {Math.max(bestScore, hud.score).toLocaleString()}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-400">제거한 단어</div>
            <div className="mt-0.5 font-mono-tabular text-base font-semibold text-slate-100">
              {hud.totalCleared}개
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-400">최대 연속 · 정확도</div>
            <div className="mt-0.5 font-mono-tabular text-base font-semibold text-slate-100">
              {hud.maxCombo}콤보 · {accuracy}%
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          {gameState === 'PAUSED' && (
            <button
              type="button"
              onClick={onResume}
              className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 text-sm font-bold text-slate-950 transition-colors hover:bg-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 whitespace-nowrap"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>계속하기</span>
            </button>
          )}

          <button
            type="button"
            onClick={onRestart}
            className={`flex h-11 flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 whitespace-nowrap ${
              gameState === 'PAUSED'
                ? 'border border-slate-700 bg-slate-800 text-slate-100 hover:bg-slate-700'
                : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
            }`}
          >
            <RotateCcw className="h-4 w-4" />
            <span>다시 하기</span>
          </button>

          <button
            type="button"
            onClick={onReturnTitle}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400 whitespace-nowrap"
          >
            <Home className="h-4 w-4" />
            <span>처음으로</span>
          </button>
        </div>
      </div>
    </div>
  );
};
