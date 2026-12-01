import React from 'react';
import { Play, Volume2, VolumeX } from 'lucide-react';
import { ITEM_META, STAGES } from '../data/stages';

interface TitleScreenProps {
  selectedStage: number;
  bestScore: number;
  isMuted: boolean;
  onSelectStage: (stage: number) => void;
  onStartGame: () => void;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  selectedStage,
  bestScore,
  isMuted,
  onSelectStage,
  onStartGame,
  onToggleMute,
}) => {
  const activeStageConfig = STAGES[selectedStage - 1];

  return (
    <div className="pointer-events-auto absolute inset-0 z-20 flex flex-col justify-between px-6 py-6 md:px-12 md:py-8">
      {/* Top minimal utility row */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3 text-sm text-slate-300">
          <span>추억의 한글 타자 아케이드</span>
          {bestScore > 0 && (
            <>
              <span aria-hidden="true" className="text-slate-500">
                ·
              </span>
              <span className="text-slate-200">
                최고 기록{' '}
                <strong className="font-mono-tabular text-sky-300">
                  {bestScore.toLocaleString()}
                </strong>
                점
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={isMuted ? '소리 켜기' : '소리 끄기'}
          className="flex h-10 items-center gap-2 rounded-lg border border-slate-700/70 bg-slate-900/75 px-3.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-800/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 whitespace-nowrap shrink-0"
        >
          {isMuted ? <VolumeX className="h-4 w-4 text-slate-400" /> : <Volume2 className="h-4 w-4 text-sky-400" />}
          <span>{isMuted ? '음소거' : '효과음 켜짐'}</span>
        </button>
      </div>

      {/* Center hero lockup + 10-stage selector */}
      <div className="mx-auto flex w-full max-w-4xl flex-col items-center text-center">
        {/* Bespoke inline SVG Title Lockup */}
        <div className="mb-4 flex flex-col items-center">
          <svg
            viewBox="0 0 360 112"
            className="h-24 w-auto md:h-28"
            role="img"
            aria-label="산성비 로고"
          >
            <defs>
              <linearGradient id="acidTitleGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#F8FAFC" />
                <stop offset="55%" stopColor="#BAE6FD" />
                <stop offset="100%" stopColor="#34D399" />
              </linearGradient>
              <linearGradient id="dropAccentGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#38BDF8" />
                <stop offset="100%" stopColor="#10B981" />
              </linearGradient>
            </defs>

            {/* Decorative raindrop emblem on left */}
            <path
              d="M44 26 C44 26 28 48 28 60 C28 69 35 76 44 76 C53 76 60 69 60 60 C60 48 44 26 44 26 Z"
              fill="url(#dropAccentGrad)"
              opacity="0.9"
            />
            <path
              d="M39 54 C37 58 37 63 40 66"
              stroke="#E0F2FE"
              strokeWidth="2.5"
              strokeLinecap="round"
              fill="none"
            />

            {/* Falling streak accents */}
            <line x1="22" y1="20" x2="16" y2="38" stroke="#38BDF8" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
            <line x1="336" y1="22" x2="328" y2="44" stroke="#34D399" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
            <line x1="346" y1="48" x2="340" y2="66" stroke="#38BDF8" strokeWidth="2" strokeLinecap="round" opacity="0.4" />

            {/* Korean Display Wordmark */}
            <text
              x="196"
              y="76"
              textAnchor="middle"
              fill="url(#acidTitleGrad)"
              style={{
                fontFamily: '"Do Hyeon", "Noto Sans KR", sans-serif',
                fontSize: '72px',
                letterSpacing: '6px',
              }}
            >
              산성비
            </text>
          </svg>

          <p className="mt-1 max-w-xl text-sm text-slate-300 md:text-base" style={{ textWrap: 'balance' }}>
            하늘에서 떨어지는 산성비 단어를 빠르게 입력해 수위 상승을 막으세요.
          </p>
        </div>

        {/* 10-Stage Selector */}
        <div className="w-full rounded-2xl border border-slate-700/60 bg-slate-900/75 p-4 md:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-left">
            <span className="text-sm font-semibold text-slate-100">
              시작 단계 선택 (1단계 ~ 10단계)
            </span>
            <span className="text-xs text-slate-300">
              선택됨:{' '}
              <strong className="text-sky-300">
                {activeStageConfig.stage}단계 · {activeStageConfig.name}
              </strong>{' '}
              <span aria-hidden="true" className="text-slate-500">
                ·
              </span>{' '}
              {activeStageConfig.difficultyLabel}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {STAGES.map((stageCfg) => {
              const isSelected = stageCfg.stage === selectedStage;
              const speedFactor = (stageCfg.baseSpeed / 40).toFixed(1);
              return (
                <button
                  key={stageCfg.stage}
                  type="button"
                  onClick={() => onSelectStage(stageCfg.stage)}
                  className={`flex flex-col items-start rounded-xl border px-3 py-2 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
                    isSelected
                      ? 'border-sky-400 bg-sky-500/20 text-white'
                      : 'border-slate-700/70 bg-slate-800/55 text-slate-300 hover:border-slate-500 hover:bg-slate-800/85 hover:text-white'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="text-xs font-bold whitespace-nowrap shrink-0">
                      {stageCfg.stage}단계
                    </span>
                    <span
                      className={`font-mono-tabular text-[11px] whitespace-nowrap shrink-0 ${
                        isSelected ? 'text-sky-300' : 'text-slate-400'
                      }`}
                    >
                      {speedFactor}x
                    </span>
                  </div>
                  <span className="mt-0.5 w-full truncate text-xs text-slate-300">
                    {stageCfg.name}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Unboxed special item legend */}
          <div className="mt-3.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-slate-700/50 pt-3 text-xs text-slate-300">
            <span className="text-slate-400">특수 아이템 단어:</span>
            {Object.values(ITEM_META).map((item, idx) => (
              <React.Fragment key={item.type}>
                {idx > 0 && (
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                )}
                <span className="whitespace-nowrap">
                  <span style={{ color: item.accentColor }}>{item.symbol}</span>{' '}
                  <strong className="font-medium text-slate-100">{item.label}</strong>{' '}
                  <span className="text-slate-400">({item.description})</span>
                </span>
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Primary CTA */}
        <button
          type="button"
          onClick={onStartGame}
          className="mt-5 inline-flex h-12 items-center gap-2.5 rounded-xl bg-sky-500 px-8 text-base font-bold text-slate-950 shadow-lg shadow-sky-500/20 transition-transform duration-150 hover:bg-sky-400 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 whitespace-nowrap shrink-0"
        >
          <Play className="h-5 w-5 fill-current" />
          <span>{selectedStage}단계부터 게임 시작</span>
        </button>
      </div>

      {/* Single flat control-hint line */}
      <div className="text-center text-xs text-slate-400">
        단어 입력 후 Enter 또는 Space 제출 · 일시정지 Esc · 시작하기 Enter
      </div>
    </div>
  );
};
