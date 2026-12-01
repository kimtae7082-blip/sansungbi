import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import { getStageConfig, ITEM_META, MAX_LIVES, MAX_STAGE } from '../data/stages';
import {
  GameState,
  HudSnapshot,
  ItemType,
  StageBannerInfo,
} from '../types/game';
import { getHangulMatchInfo } from '../utils/hangul';
import { soundEngine } from '../utils/sound';

const BACKDROP_URL = '/src/assets/images/acid_rain_sky_backdrop_1796104112926.jpg';

interface FallingWord {
  id: number;
  text: string;
  x: number;
  y: number;
  speed: number;
  width: number;
  height: number;
  itemType: ItemType | null;
  wobblePhase: number;
  spawnAlpha: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  gravity: number;
}

interface RainStreak {
  x: number;
  y: number;
  length: number;
  speed: number;
  alpha: number;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

interface InterceptBeam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
}

interface LightningArc {
  points: Array<{ x: number; y: number }>;
  life: number;
  maxLife: number;
}

interface AcidRipple {
  x: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

export interface GameCanvasHandle {
  startNewGame: (startStage: number) => void;
  submitWord: (rawWord: string) => {
    matched: boolean;
    word?: string;
    itemType?: ItemType | null;
    points?: number;
  };
}

interface GameCanvasProps {
  gameState: GameState;
  currentInputRef: React.MutableRefObject<string>;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onStageAdvance: (banner: StageBannerInfo) => void;
  onGameOver: (finalSnapshot: HudSnapshot) => void;
  onVictory: (finalSnapshot: HudSnapshot) => void;
  onPlayfieldClick?: () => void;
}

const ITEM_TYPES: ItemType[] = ['freeze', 'clear_all', 'heal', 'double_score'];

export const GameCanvas = forwardRef<GameCanvasHandle, GameCanvasProps>(
  function GameCanvas(
    {
      gameState,
      currentInputRef,
      onHudUpdate,
      onStageAdvance,
      onGameOver,
      onVictory,
      onPlayfieldClick,
    },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const gameStateRef = useRef<GameState>(gameState);
    gameStateRef.current = gameState;

    const callbacksRef = useRef({
      onHudUpdate,
      onStageAdvance,
      onGameOver,
      onVictory,
    });
    callbacksRef.current = {
      onHudUpdate,
      onStageAdvance,
      onGameOver,
      onVictory,
    };

    const backdropImgRef = useRef<HTMLImageElement | null>(null);
    const backdropLoadedRef = useRef(false);

    // Simulation state stored entirely in a single mutable ref for 60fps isolation
    const simRef = useRef({
      width: 1280,
      height: 720,
      nextWordId: 1,
      stage: 1,
      stageCleared: 0,
      score: 0,
      combo: 0,
      maxCombo: 0,
      lives: MAX_LIVES,
      totalCleared: 0,
      totalAttempts: 0,
      totalHits: 0,
      freezeRemainingMs: 0,
      doubleScoreRemainingMs: 0,
      spawnElapsedMs: 0,
      hitstopMs: 0,
      shakeIntensity: 0,
      hitFlashAlpha: 0,
      acidLevelDisplay: 0,
      wavePhase: 0,
      words: [] as FallingWord[],
      particles: [] as Particle[],
      rain: [] as RainStreak[],
      floatingTexts: [] as FloatingText[],
      beams: [] as InterceptBeam[],
      lightningArcs: [] as LightningArc[],
      ripples: [] as AcidRipple[],
      recentWords: [] as string[],
      lastHudPushAt: 0,
      lastHudKey: '',
    });

    const getSnapshot = (): HudSnapshot => {
      const s = simRef.current;
      const cfg = getStageConfig(s.stage);
      const progressRatio = Math.min(1, s.stageCleared / cfg.targetWords);
      const speedMult = Number(
        ((cfg.baseSpeed / 40) * (1 + progressRatio * 0.14)).toFixed(1)
      );
      return {
        stage: s.stage,
        stageName: cfg.name,
        stageCleared: s.stageCleared,
        stageTarget: cfg.targetWords,
        score: s.score,
        combo: s.combo,
        maxCombo: s.maxCombo,
        lives: s.lives,
        maxLives: MAX_LIVES,
        totalCleared: s.totalCleared,
        totalAttempts: s.totalAttempts,
        totalHits: s.totalHits,
        freezeRemainingMs: Math.max(0, s.freezeRemainingMs),
        doubleScoreRemainingMs: Math.max(0, s.doubleScoreRemainingMs),
        speedMultiplier: speedMult,
      };
    };

    const pushHudIfNeeded = (force = false) => {
      const snap = getSnapshot();
      const now = performance.now();
      const key = `${snap.stage}|${snap.stageCleared}|${snap.score}|${snap.combo}|${snap.lives}|${Math.ceil(snap.freezeRemainingMs / 100)}|${Math.ceil(snap.doubleScoreRemainingMs / 100)}`;
      if (force || key !== simRef.current.lastHudKey || now - simRef.current.lastHudPushAt > 120) {
        simRef.current.lastHudKey = key;
        simRef.current.lastHudPushAt = now;
        callbacksRef.current.onHudUpdate(snap);
      }
    };

    const spawnParticles = (
      x: number,
      y: number,
      color: string,
      count: number,
      speedScale = 1
    ) => {
      const s = simRef.current;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
        const speed = (65 + Math.random() * 145) * speedScale;
        s.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 35,
          radius: 1.8 + Math.random() * 2.6,
          alpha: 1,
          life: 0,
          maxLife: 0.42 + Math.random() * 0.28,
          color,
          gravity: 260,
        });
      }
    };

    const spawnWord = () => {
      const s = simRef.current;
      const cfg = getStageConfig(s.stage);
      if (s.words.length >= cfg.maxConcurrent) return;

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');

      // Choose a word not currently active or very recently spawned
      const activeSet = new Set(s.words.map((w) => w.text));
      const recentSet = new Set(s.recentWords);
      let candidates = cfg.words.filter((w) => !activeSet.has(w) && !recentSet.has(w));
      if (candidates.length === 0) {
        candidates = cfg.words.filter((w) => !activeSet.has(w));
      }
      if (candidates.length === 0) {
        candidates = cfg.words;
      }

      const text = candidates[Math.floor(Math.random() * candidates.length)];
      s.recentWords.push(text);
      if (s.recentWords.length > 10) {
        s.recentWords.shift();
      }

      // Measure width accurately
      let textWidth = text.length * 18;
      if (ctx) {
        ctx.save();
        ctx.font = '700 18px "Noto Sans KR", sans-serif';
        textWidth = ctx.measureText(text).width;
        ctx.restore();
      }

      const isItem = Math.random() < cfg.itemChance;
      let itemType: ItemType | null = null;
      if (isItem) {
        // Favor heal slightly when lives are low
        if (s.lives < MAX_LIVES && Math.random() < 0.34) {
          itemType = 'heal';
        } else {
          itemType = ITEM_TYPES[Math.floor(Math.random() * ITEM_TYPES.length)];
        }
      }

      const capsuleWidth = Math.max(82, textWidth + (itemType ? 56 : 34));
      const capsuleHeight = 38;
      const minX = 24;
      const maxX = Math.max(minX + 20, s.width - capsuleWidth - 24);

      // Find non-overlapping horizontal slot near top
      let chosenX = minX + Math.random() * (maxX - minX);
      for (let attempt = 0; attempt < 8; attempt++) {
        const candidateX = minX + Math.random() * (maxX - minX);
        const overlapsTop = s.words.some(
          (w) =>
            w.y < 150 &&
            candidateX < w.x + w.width + 14 &&
            candidateX + capsuleWidth + 14 > w.x
        );
        if (!overlapsTop) {
          chosenX = candidateX;
          break;
        }
      }

      const progressRatio = Math.min(1, s.stageCleared / cfg.targetWords);
      const speed =
        (cfg.baseSpeed + (Math.random() * 2 - 1) * cfg.speedVariance) *
        (1 + progressRatio * 0.14);

      s.words.push({
        id: s.nextWordId++,
        text,
        x: chosenX,
        y: 72,
        speed,
        width: capsuleWidth,
        height: capsuleHeight,
        itemType,
        wobblePhase: Math.random() * Math.PI * 2,
        spawnAlpha: 0,
      });
    };

    const advanceOrCompleteStage = () => {
      const s = simRef.current;
      const cfg = getStageConfig(s.stage);
      if (s.stageCleared < cfg.targetWords) return;

      if (s.stage >= MAX_STAGE) {
        // Cleared Stage 10!
        s.words.forEach((w) => {
          spawnParticles(w.x + w.width / 2, w.y + w.height / 2, '#38BDF8', 12, 1.1);
        });
        s.words = [];
        soundEngine.playVictory();
        const finalSnap = getSnapshot();
        pushHudIfNeeded(true);
        callbacksRef.current.onVictory(finalSnap);
        return;
      }

      // Advance to next stage
      s.stage += 1;
      s.stageCleared = 0;
      s.spawnElapsedMs = 0;
      const nextCfg = getStageConfig(s.stage);

      // Vaporize leftover words cleanly into bonus points
      const bonusPerWord = 20;
      s.words.forEach((w) => {
        s.score += bonusPerWord;
        spawnParticles(w.x + w.width / 2, w.y + w.height / 2, '#7DD3FC', 10, 0.9);
      });
      s.words = [];

      soundEngine.playStageClear();
      callbacksRef.current.onStageAdvance({
        stage: nextCfg.stage,
        stageName: nextCfg.name,
        difficultyLabel: nextCfg.difficultyLabel,
        speedMultiplier: Number((nextCfg.baseSpeed / 40).toFixed(1)),
      });

      // Spawn initial word shortly after advancing
      s.spawnElapsedMs = nextCfg.spawnIntervalMs * 0.65;
    };

    useImperativeHandle(ref, () => ({
      startNewGame: (startStage: number) => {
        const s = simRef.current;
        const clampedStage = Math.max(1, Math.min(MAX_STAGE, startStage));
        s.stage = clampedStage;
        s.stageCleared = 0;
        s.score = 0;
        s.combo = 0;
        s.maxCombo = 0;
        s.lives = MAX_LIVES;
        s.totalCleared = 0;
        s.totalAttempts = 0;
        s.totalHits = 0;
        s.freezeRemainingMs = 0;
        s.doubleScoreRemainingMs = 0;
        s.spawnElapsedMs = getStageConfig(clampedStage).spawnIntervalMs * 0.72;
        s.hitstopMs = 0;
        s.shakeIntensity = 0;
        s.hitFlashAlpha = 0;
        s.acidLevelDisplay = 0;
        s.words = [];
        s.particles = [];
        s.floatingTexts = [];
        s.beams = [];
        s.lightningArcs = [];
        s.ripples = [];
        s.recentWords = [];
        spawnWord();
        pushHudIfNeeded(true);
      },

      submitWord: (rawWord: string) => {
        const trimmed = rawWord.trim();
        if (!trimmed || gameStateRef.current !== 'PLAYING') {
          return { matched: false };
        }

        const s = simRef.current;
        s.totalAttempts += 1;

        // Match the lowest (closest to danger) word if duplicates ever exist
        let matchIndex = -1;
        let maxY = -Infinity;
        for (let i = 0; i < s.words.length; i++) {
          if (s.words[i].text === trimmed && s.words[i].y > maxY) {
            maxY = s.words[i].y;
            matchIndex = i;
          }
        }

        if (matchIndex === -1) {
          s.combo = 0;
          soundEngine.playWrongSubmit();
          pushHudIfNeeded(true);
          return { matched: false };
        }

        const target = s.words[matchIndex];
        s.words.splice(matchIndex, 1);

        s.totalHits += 1;
        s.combo += 1;
        if (s.combo > s.maxCombo) s.maxCombo = s.combo;
        s.totalCleared += 1;
        s.stageCleared += 1;

        const multiplier = s.doubleScoreRemainingMs > 0 ? 2 : 1;
        const basePoints = (50 + target.text.length * 15 + Math.min(s.combo, 20) * 5) * multiplier;
        s.score += basePoints;

        const cx = target.x + target.width / 2;
        const cy = target.y + target.height / 2;
        const beamColor = target.itemType
          ? ITEM_META[target.itemType].accentColor
          : '#38BDF8';

        // Intercept beam from bottom typing emitter
        s.beams.push({
          x1: s.width / 2,
          y1: s.height - 96,
          x2: cx,
          y2: cy,
          color: beamColor,
          life: 0,
          maxLife: 0.19,
        });

        spawnParticles(cx, cy, beamColor, 16, 1.05);

        s.floatingTexts.push({
          x: cx,
          y: cy - 10,
          vy: -55,
          text: multiplier > 1 ? `+${basePoints} (2배)` : `+${basePoints}`,
          color: beamColor,
          life: 0,
          maxLife: 0.85,
          scale: s.combo >= 5 ? 1.12 : 1,
        });

        if (target.itemType) {
          soundEngine.playItem(target.itemType);
          const itemType = target.itemType;

          if (itemType === 'freeze') {
            s.freezeRemainingMs = 4200;
            s.floatingTexts.push({
              x: cx,
              y: cy - 34,
              vy: -42,
              text: '❄ 빙결 발동!',
              color: '#7DD3FC',
              life: 0,
              maxLife: 1.05,
              scale: 1.15,
            });
          } else if (itemType === 'heal') {
            if (s.lives < MAX_LIVES) {
              s.lives += 1;
            } else {
              s.score += 100 * multiplier;
            }
            s.floatingTexts.push({
              x: cx,
              y: cy - 34,
              vy: -42,
              text: '♥ 생명력 회복!',
              color: '#6EE7B7',
              life: 0,
              maxLife: 1.05,
              scale: 1.15,
            });
          } else if (itemType === 'double_score') {
            s.doubleScoreRemainingMs = 8000;
            s.floatingTexts.push({
              x: cx,
              y: cy - 34,
              vy: -42,
              text: '★ 8초간 2배!',
              color: '#FDBA74',
              life: 0,
              maxLife: 1.05,
              scale: 1.15,
            });
          } else if (itemType === 'clear_all') {
            // Chain lightning across all remaining words
            const extraCleared = s.words.length;
            let prevX = cx;
            let prevY = cy;
            s.words.forEach((w) => {
              const wx = w.x + w.width / 2;
              const wy = w.y + w.height / 2;
              const midX = (prevX + wx) / 2 + (Math.random() - 0.5) * 34;
              const midY = (prevY + wy) / 2 + (Math.random() - 0.5) * 24;
              s.lightningArcs.push({
                points: [
                  { x: prevX, y: prevY },
                  { x: midX, y: midY },
                  { x: wx, y: wy },
                ],
                life: 0,
                maxLife: 0.34,
              });
              prevX = wx;
              prevY = wy;

              const pts = 60 * multiplier;
              s.score += pts;
              s.totalCleared += 1;
              s.stageCleared += 1;
              spawnParticles(wx, wy, '#FDE047', 14, 1.1);
              s.floatingTexts.push({
                x: wx,
                y: wy - 8,
                vy: -48,
                text: `+${pts}`,
                color: '#FDE047',
                life: 0,
                maxLife: 0.75,
                scale: 1,
              });
            });
            s.words = [];
            s.shakeIntensity = Math.max(s.shakeIntensity, 6);
            s.floatingTexts.push({
              x: cx,
              y: cy - 34,
              vy: -40,
              text:
                extraCleared > 0
                  ? `⚡ 전체 소멸! (+${extraCleared})`
                  : '⚡ 번개 방전!',
              color: '#FDE047',
              life: 0,
              maxLife: 1.1,
              scale: 1.18,
            });
          }
        } else {
          soundEngine.playHit(s.combo);
        }

        advanceOrCompleteStage();
        pushHudIfNeeded(true);

        return {
          matched: true,
          word: target.text,
          itemType: target.itemType,
          points: basePoints,
        };
      },
    }));

    // Load key art backdrop image
    useEffect(() => {
      const img = new Image();
      img.src = BACKDROP_URL;
      img.onload = () => {
        backdropImgRef.current = img;
        backdropLoadedRef.current = true;
      };
    }, []);

    // ResizeObserver for crisp DPR scaling
    useEffect(() => {
      const container = containerRef.current;
      const canvas = canvasRef.current;
      if (!container || !canvas) return;

      const updateSize = () => {
        const rect = container.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(320, Math.floor(rect.width));
        const h = Math.max(320, Math.floor(rect.height));

        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        simRef.current.width = w;
        simRef.current.height = h;

        // Clamp existing words within new bounds
        simRef.current.words.forEach((word) => {
          word.x = Math.min(word.x, Math.max(16, w - word.width - 16));
        });
      };

      updateSize();
      const observer = new ResizeObserver(updateSize);
      observer.observe(container);
      return () => observer.disconnect();
    }, []);

    // Initialize ambient rain streaks
    useEffect(() => {
      const s = simRef.current;
      s.rain = [];
      for (let i = 0; i < 160; i++) {
        s.rain.push({
          x: Math.random() * 1600,
          y: Math.random() * 900,
          length: 14 + Math.random() * 20,
          speed: 360 + Math.random() * 240,
          alpha: 0.1 + Math.random() * 0.18,
        });
      }
    }, []);

    // Main 60fps simulation & render loop
    useEffect(() => {
      let rafId = 0;
      let lastTime = performance.now();

      const tick = (now: number) => {
        const rawDt = (now - lastTime) / 1000;
        lastTime = now;
        const dt = Math.min(rawDt, 0.05);

        const s = simRef.current;
        const state = gameStateRef.current;
        const cfg = getStageConfig(s.stage);

        // Ambient rain & waves run on Title and Playing (frozen on Pause)
        if (state !== 'PAUSED') {
          s.wavePhase += dt * 2.1;

          // Update rain streaks
          const targetRainCount = state === 'TITLE_MENU' ? 85 : cfg.rainDensity;
          while (s.rain.length < targetRainCount) {
            s.rain.push({
              x: Math.random() * s.width,
              y: -30,
              length: 14 + Math.random() * 22,
              speed: 360 + Math.random() * 260 + s.stage * 28,
              alpha: 0.1 + Math.random() * 0.2,
            });
          }

          const rainFreezeScale = s.freezeRemainingMs > 0 ? 0.15 : 1;
          for (let i = 0; i < Math.min(s.rain.length, targetRainCount); i++) {
            const r = s.rain[i];
            r.y += r.speed * dt * rainFreezeScale;
            r.x -= r.speed * 0.14 * dt * rainFreezeScale;
            if (r.y > s.height + 20) {
              r.y = -25;
              r.x = Math.random() * (s.width + 120);
            }
            if (r.x < -30) {
              r.x = s.width + 20;
            }
          }
        }

        // Active Gameplay Simulation
        if (state === 'PLAYING') {
          if (s.hitstopMs > 0) {
            s.hitstopMs = Math.max(0, s.hitstopMs - dt * 1000);
          } else {
            // Timers
            if (s.freezeRemainingMs > 0) {
              s.freezeRemainingMs = Math.max(0, s.freezeRemainingMs - dt * 1000);
            }
            if (s.doubleScoreRemainingMs > 0) {
              s.doubleScoreRemainingMs = Math.max(0, s.doubleScoreRemainingMs - dt * 1000);
            }

            // Spawn words when not frozen
            if (s.freezeRemainingMs <= 0) {
              s.spawnElapsedMs += dt * 1000;
              if (s.spawnElapsedMs >= cfg.spawnIntervalMs) {
                s.spawnElapsedMs = 0;
                spawnWord();
              }
            }

            // Acid water height level based on lost lives
            const targetAcidRatio = (MAX_LIVES - s.lives) / MAX_LIVES;
            s.acidLevelDisplay += (targetAcidRatio - s.acidLevelDisplay) * Math.min(1, dt * 6);
            const baseWaterHeight = 74 + s.acidLevelDisplay * 56;
            const waterSurfaceY = s.height - baseWaterHeight;

            // Update falling words
            const fallScale = s.freezeRemainingMs > 0 ? 0 : 1;
            let lostLifeThisFrame = false;

            for (let i = s.words.length - 1; i >= 0; i--) {
              const w = s.words[i];
              w.spawnAlpha = Math.min(1, w.spawnAlpha + dt * 5);
              w.y += w.speed * dt * fallScale;

              // Check collision with acid surface
              if (w.y + w.height >= waterSurfaceY + 4) {
                const wx = w.x + w.width / 2;
                s.words.splice(i, 1);

                s.lives = Math.max(0, s.lives - 1);
                s.combo = 0;
                s.hitstopMs = 45;
                s.shakeIntensity = 9;
                s.hitFlashAlpha = 0.42;

                s.ripples.push({
                  x: wx,
                  radius: 6,
                  maxRadius: 68,
                  alpha: 0.85,
                });
                spawnParticles(wx, waterSurfaceY, '#34D399', 18, 1.15);
                s.floatingTexts.push({
                  x: wx,
                  y: waterSurfaceY - 18,
                  vy: -40,
                  text: '산성비 피해! -1',
                  color: '#FB7185',
                  life: 0,
                  maxLife: 0.95,
                  scale: 1.05,
                });

                soundEngine.playMiss();
                lostLifeThisFrame = true;
              }
            }

            if (lostLifeThisFrame && s.lives <= 0) {
              soundEngine.playGameOver();
              const finalSnap = getSnapshot();
              pushHudIfNeeded(true);
              callbacksRef.current.onGameOver(finalSnap);
            }
          }
        }

        // Update visual effects even during hitstop/end states
        if (state !== 'PAUSED') {
          s.shakeIntensity *= Math.pow(0.001, dt);
          if (s.shakeIntensity < 0.2) s.shakeIntensity = 0;
          s.hitFlashAlpha = Math.max(0, s.hitFlashAlpha - dt * 1.6);

          for (let i = s.particles.length - 1; i >= 0; i--) {
            const p = s.particles[i];
            p.life += dt;
            if (p.life >= p.maxLife) {
              s.particles.splice(i, 1);
              continue;
            }
            p.vy += p.gravity * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.alpha = 1 - p.life / p.maxLife;
          }

          for (let i = s.floatingTexts.length - 1; i >= 0; i--) {
            const ft = s.floatingTexts[i];
            ft.life += dt;
            if (ft.life >= ft.maxLife) {
              s.floatingTexts.splice(i, 1);
              continue;
            }
            ft.y += ft.vy * dt;
          }

          for (let i = s.beams.length - 1; i >= 0; i--) {
            const b = s.beams[i];
            b.life += dt;
            if (b.life >= b.maxLife) {
              s.beams.splice(i, 1);
            }
          }

          for (let i = s.lightningArcs.length - 1; i >= 0; i--) {
            const arc = s.lightningArcs[i];
            arc.life += dt;
            if (arc.life >= arc.maxLife) {
              s.lightningArcs.splice(i, 1);
            }
          }

          for (let i = s.ripples.length - 1; i >= 0; i--) {
            const rp = s.ripples[i];
            rp.radius += dt * 115;
            rp.alpha = Math.max(0, 1 - rp.radius / rp.maxRadius);
            if (rp.radius >= rp.maxRadius) {
              s.ripples.splice(i, 1);
            }
          }

          if (state === 'PLAYING') {
            pushHudIfNeeded(false);
          }
        }

        // Render Frame
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (ctx) {
          renderScene(ctx);
        }

        rafId = requestAnimationFrame(tick);
      };

      const renderScene = (ctx: CanvasRenderingContext2D) => {
        const s = simRef.current;
        const state = gameStateRef.current;
        const cfg = getStageConfig(s.stage);
        const w = s.width;
        const h = s.height;

        ctx.save();

        // Camera Shake
        if (s.shakeIntensity > 0) {
          const dx = (Math.random() - 0.5) * 2 * s.shakeIntensity;
          const dy = (Math.random() - 0.5) * 2 * s.shakeIntensity;
          ctx.translate(dx, dy);
        }

        // 1. Background sky gradient fallback + key art image cover
        const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
        bgGrad.addColorStop(0, '#09101E');
        bgGrad.addColorStop(0.65, '#0F1B30');
        bgGrad.addColorStop(1, '#132238');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);

        if (backdropLoadedRef.current && backdropImgRef.current) {
          const img = backdropImgRef.current;
          const imgAspect = img.naturalWidth / img.naturalHeight;
          const viewAspect = w / h;
          let drawW = w;
          let drawH = h;
          let offsetX = 0;
          let offsetY = 0;

          if (viewAspect > imgAspect) {
            drawW = w;
            drawH = w / imgAspect;
            offsetY = (h - drawH) * 0.72;
          } else {
            drawH = h;
            drawW = h * imgAspect;
            offsetX = (w - drawW) * 0.5;
          }
          ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

          // Measured contrast scrim so falling words always remain crisp
          const scrimGrad = ctx.createLinearGradient(0, 0, 0, h);
          scrimGrad.addColorStop(0, 'rgba(8, 14, 26, 0.58)');
          scrimGrad.addColorStop(0.55, 'rgba(10, 18, 32, 0.44)');
          scrimGrad.addColorStop(1, 'rgba(9, 16, 29, 0.65)');
          ctx.fillStyle = scrimGrad;
          ctx.fillRect(0, 0, w, h);
        }

        // 2. Ambient Rain Streaks
        const activeRainCount = state === 'TITLE_MENU' ? 85 : Math.min(s.rain.length, cfg.rainDensity);
        ctx.lineCap = 'round';
        for (let i = 0; i < activeRainCount; i++) {
          const r = s.rain[i];
          ctx.strokeStyle =
            s.freezeRemainingMs > 0
              ? `rgba(186, 230, 253, ${r.alpha * 1.4})`
              : `rgba(148, 197, 255, ${r.alpha})`;
          ctx.lineWidth = s.stage >= 8 ? 1.4 : 1.05;
          ctx.beginPath();
          ctx.moveTo(r.x, r.y);
          ctx.lineTo(r.x - r.length * 0.14, r.y + r.length);
          ctx.stroke();
        }

        // Freeze frost vignette
        if (s.freezeRemainingMs > 0 && state === 'PLAYING') {
          const frostAlpha = Math.min(0.22, (s.freezeRemainingMs / 4200) * 0.24);
          ctx.fillStyle = `rgba(56, 189, 248, ${frostAlpha})`;
          ctx.fillRect(0, 0, w, h);
        }

        // 3. Intercept Beams
        for (const beam of s.beams) {
          const alpha = 1 - beam.life / beam.maxLife;
          ctx.save();
          ctx.globalAlpha = alpha * 0.8;
          ctx.strokeStyle = beam.color;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(beam.x1, beam.y1);
          ctx.lineTo(beam.x2, beam.y2);
          ctx.stroke();
          ctx.restore();
        }

        // 4. Lightning Arcs (from clear_all item)
        for (const arc of s.lightningArcs) {
          const alpha = 1 - arc.life / arc.maxLife;
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 3;
          ctx.beginPath();
          arc.points.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          });
          ctx.stroke();
          ctx.restore();
        }

        // 5. Acid Water Pool at Bottom
        const baseWaterHeight = 74 + s.acidLevelDisplay * 56;
        const waterSurfaceY = h - baseWaterHeight;
        const dangerZoneY = waterSurfaceY - 125;

        // Subtle danger threshold line during play
        if (state === 'PLAYING' || state === 'PAUSED') {
          ctx.save();
          ctx.setLineDash([6, 8]);
          ctx.strokeStyle = 'rgba(251, 113, 133, 0.22)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, dangerZoneY);
          ctx.lineTo(w, dangerZoneY);
          ctx.stroke();
          ctx.restore();
        }

        // Translucent Acid Water Waves
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, h);
        ctx.lineTo(0, waterSurfaceY);
        for (let x = 0; x <= w; x += 28) {
          const waveY =
            waterSurfaceY +
            Math.sin(x * 0.015 + s.wavePhase) * 4.5 +
            Math.cos(x * 0.028 - s.wavePhase * 0.8) * 2.5;
          ctx.lineTo(x, waveY);
        }
        ctx.lineTo(w, h);
        ctx.closePath();

        const acidGrad = ctx.createLinearGradient(0, waterSurfaceY, 0, h);
        acidGrad.addColorStop(0, 'rgba(16, 185, 129, 0.34)');
        acidGrad.addColorStop(0.45, 'rgba(5, 150, 105, 0.56)');
        acidGrad.addColorStop(1, 'rgba(6, 78, 59, 0.85)');
        ctx.fillStyle = acidGrad;
        ctx.fill();

        // Luminous acid surface rim
        ctx.beginPath();
        for (let x = 0; x <= w; x += 28) {
          const waveY =
            waterSurfaceY +
            Math.sin(x * 0.015 + s.wavePhase) * 4.5 +
            Math.cos(x * 0.028 - s.wavePhase * 0.8) * 2.5;
          if (x === 0) ctx.moveTo(x, waveY);
          else ctx.lineTo(x, waveY);
        }
        ctx.strokeStyle = 'rgba(110, 231, 183, 0.65)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();

        // Surface splash ripples
        for (const rp of s.ripples) {
          ctx.save();
          ctx.strokeStyle = `rgba(110, 231, 183, ${rp.alpha})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(rp.x, waterSurfaceY + 4, rp.radius, rp.radius * 0.24, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // 6. Falling Words
        if (state === 'PLAYING' || state === 'PAUSED') {
          const typedInput = currentInputRef.current;

          for (const word of s.words) {
            const inDanger = word.y + word.height >= dangerZoneY;
            const matchInfo = getHangulMatchInfo(word.text, typedInput);
            const itemMeta = word.itemType ? ITEM_META[word.itemType] : null;

            const jitterX =
              inDanger && state === 'PLAYING' && s.freezeRemainingMs <= 0
                ? Math.sin(s.wavePhase * 12 + word.wobblePhase) * 1.4
                : 0;
            const drawX = word.x + jitterX;
            const drawY = word.y;

            ctx.save();
            ctx.globalAlpha = word.spawnAlpha;

            // Subtle falling raindrop trail above capsule
            const trailGrad = ctx.createLinearGradient(
              drawX + word.width / 2,
              drawY - 26,
              drawX + word.width / 2,
              drawY
            );
            trailGrad.addColorStop(0, 'rgba(148, 163, 184, 0)');
            trailGrad.addColorStop(
              1,
              itemMeta
                ? itemMeta.borderColor
                : inDanger
                  ? 'rgba(251, 113, 133, 0.55)'
                  : 'rgba(125, 211, 252, 0.4)'
            );
            ctx.strokeStyle = trailGrad;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(drawX + word.width / 2, drawY - 26);
            ctx.lineTo(drawX + word.width / 2, drawY);
            ctx.stroke();

            // Capsule Fill & Border
            const radius = 10;
            ctx.beginPath();
            ctx.roundRect(drawX, drawY, word.width, word.height, radius);

            if (itemMeta) {
              ctx.fillStyle = itemMeta.bgColor;
            } else if (inDanger) {
              ctx.fillStyle = 'rgba(69, 10, 26, 0.9)';
            } else {
              ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
            }
            ctx.fill();

            if (matchInfo.isMatch) {
              ctx.lineWidth = 2;
              ctx.strokeStyle = '#38BDF8';
            } else if (itemMeta) {
              ctx.lineWidth = 1.6;
              ctx.strokeStyle = itemMeta.borderColor;
            } else if (inDanger) {
              ctx.lineWidth = 1.6;
              ctx.strokeStyle = '#FB7185';
            } else {
              ctx.lineWidth = 1;
              ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
            }
            ctx.stroke();

            // Word Text + Optional Item Symbol
            ctx.font = '700 18px "Noto Sans KR", sans-serif';
            ctx.textBaseline = 'middle';
            const textY = drawY + word.height / 2 + 1;

            let textStartX = drawX + 16;
            if (itemMeta) {
              ctx.fillStyle = itemMeta.accentColor;
              ctx.font = '700 15px "Noto Sans KR", sans-serif';
              ctx.fillText(itemMeta.symbol, drawX + 12, textY);
              textStartX = drawX + 34;
              ctx.font = '700 18px "Noto Sans KR", sans-serif';
            } else {
              const measuredW = ctx.measureText(word.text).width;
              textStartX = drawX + (word.width - measuredW) / 2;
            }

            if (matchInfo.isMatch && matchInfo.matchedCharCount > 0) {
              const prefix = word.text.slice(0, matchInfo.matchedCharCount);
              const rest = word.text.slice(matchInfo.matchedCharCount);
              const prefixW = ctx.measureText(prefix).width;

              ctx.fillStyle = '#38BDF8';
              ctx.fillText(prefix, textStartX, textY);

              ctx.fillStyle = inDanger ? '#FFE4E6' : '#F8FAFC';
              ctx.fillText(rest, textStartX + prefixW, textY);
            } else {
              ctx.fillStyle = itemMeta
                ? '#FFFFFF'
                : inDanger
                  ? '#FFE4E6'
                  : '#F1F5F9';
              ctx.fillText(word.text, textStartX, textY);
            }

            ctx.restore();
          }
        }

        // 7. Particles
        for (const p of s.particles) {
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // 8. Floating Score & Status Texts
        for (const ft of s.floatingTexts) {
          const alpha = 1 - ft.life / ft.maxLife;
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.font = `700 ${Math.round(16 * ft.scale)}px "Noto Sans KR", sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillStyle = ft.color;
          ctx.fillText(ft.text, ft.x, ft.y);
          ctx.restore();
        }

        // 9. Damage Hit Flash Vignette
        if (s.hitFlashAlpha > 0) {
          ctx.save();
          ctx.strokeStyle = `rgba(244, 63, 94, ${s.hitFlashAlpha})`;
          ctx.lineWidth = 14;
          ctx.strokeRect(0, 0, w, h);
          ctx.restore();
        }

        ctx.restore();
      };

      rafId = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(rafId);
    }, [currentInputRef]);

    return (
      <div
        ref={containerRef}
        onClick={onPlayfieldClick}
        className="relative h-full w-full overflow-hidden select-none"
      >
        <canvas ref={canvasRef} className="block h-full w-full" />
      </div>
    );
  }
);
