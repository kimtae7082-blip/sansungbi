import React from 'react';
import { Pause, Volume2, VolumeX } from 'lucide-react';
import { HudSnapshot } from '../types/game';

interface GameHudProps {
  hud: HudSnapshot;
  isMuted: boolean;
  onPause: () => void;
  onToggleMute: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  isMuted,
  onPause,
  onToggleMute,
}) => {
  const progressPct = Math.min(
    100,
    Math.round((hud.stageCleared / Math.max(1, hud.stageTarget)) * 100)
  );

  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-4 border-b border-slate-700/40 bg-slate-950/70 px-4 py-2.5 md:px-6">
      {/* Left Cluster: Stage, Progress, Speed, Active Buffs */}
      <div className="flex min-w-0 items-center gap-4 md:gap-6">
        <div className="flex items-baseline gap-2 whitespace-nowrap shrink-0">
          <span className="font-display text-xl tracking-wide text-sky-300">
            {hud.stage}단계
          </span>
          <span className="text-sm font-medium text-slate-200">
            {hud.stageName}
          </span>
        </div>

        {/* Stage Word Goal Progress */}
        <div className="hidden items-center gap-2.5 sm:flex">
          <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-800 md:w-36">
            <div
              className="h-full bg-sky-400 transition-transform duration-150 origin-left"
              style={{ transform: `scaleX(${progressPct / 100})` }}
            />
          </div>
          <span className="font-mono-tabular text-xs font-medium text-slate-300 whitespace-nowrap shrink-0">
            {hud.stageCleared}/{hud.stageTarget}
          </span>
        </div>

        <span className="hidden font-mono-tabular text-xs text-slate-400 md:inline whitespace-nowrap shrink-0">
          속도 {hud.speedMultiplier.toFixed(1)}x
        </span>

        {/* Active Buff Readouts (unboxed, non-hue-only with icon + time) */}
        {(hud.freezeRemainingMs > 0 || hud.doubleScoreRemainingMs > 0) && (
          <div className="flex items-center gap-3 text-xs font-semibold whitespace-nowrap shrink-0">
            {hud.freezeRemainingMs > 0 && (
              <span className="text-sky-300 font-mono-tabular">
                ❄ 빙결 {(hud.freezeRemainingMs / 1000).toFixed(1)}s
              </span>
            )}
            {hud.doubleScoreRemainingMs > 0 && (
              <span className="text-amber-300 font-mono-tabular">
                ★ 2배 {(hud.doubleScoreRemainingMs / 1000).toFixed(1)}s
              </span>
            )}
          </div>
        )}
      </div>

      {/* Right Cluster: Score, Combo, Lives, Controls */}
      <div className="flex items-center gap-4 md:gap-6 shrink-0">
        <div className="flex items-baseline gap-1.5 whitespace-nowrap shrink-0">
          <span className="text-xs text-slate-400">점수</span>
          <span className="font-mono-tabular text-lg font-bold text-white">
            {hud.score.toLocaleString()}
          </span>
        </div>

        <div className="hidden items-baseline gap-1.5 sm:flex whitespace-nowrap shrink-0">
          <span className="text-xs text-slate-400">연속</span>
          <span
            className={`font-mono-tabular text-base font-bold ${
              hud.combo >= 5 ? 'text-amber-300' : 'text-slate-200'
            }`}
          >
            {hud.combo}
          </span>
        </div>

        {/* Lives Gauge */}
        <div
          className="flex items-center gap-1.5 whitespace-nowrap shrink-0"
          aria-label={`남은 생명 ${hud.lives}/${hud.maxLives}`}
        >
          <div className="flex items-center gap-1">
            {Array.from({ length: hud.maxLives }).map((_, idx) => {
              const active = idx < hud.lives;
              return (
                <svg
                  key={idx}
                  viewBox="0 0 16 20"
                  className={`h-4 w-3.5 transition-opacity duration-150 ${
                    active ? 'opacity-100' : 'opacity-25'
                  }`}
                  aria-hidden="true"
                >
                  <path
                    d="M8 1 C8 1 2 8.5 2 13 C2 16.3 4.7 19 8 19 C11.3 19 14 16.3 14 13 C14 8.5 8 1 8 1 Z"
                    fill={active ? '#34D399' : '#475569'}
                  />
                </svg>
              );
            })}
          </div>
          <span className="font-mono-tabular text-xs font-medium text-slate-300">
            {hud.lives}/{hud.maxLives}
          </span>
        </div>

        {/* Action Buttons */}
        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? '소리 켜기' : '소리 끄기'}
            title={isMuted ? '소리 켜기' : '소리 끄기'}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700/70 bg-slate-900/80 text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
          >
            {isMuted ? <VolumeX className="h-4 w-4 text-slate-400" /> : <Volume2 className="h-4 w-4 text-sky-400" />}
          </button>

          <button
            type="button"
            onClick={onPause}
            aria-label="일시정지 (Esc)"
            title="일시정지 (Esc)"
            className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-700/70 bg-slate-900/80 px-3 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 whitespace-nowrap shrink-0"
          >
            <Pause className="h-3.5 w-3.5" />
            <span className="hidden md:inline">일시정지</span>
          </button>
        </div>
      </div>
    </header>
  );
};
