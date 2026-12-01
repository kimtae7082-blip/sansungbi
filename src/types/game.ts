export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER' | 'VICTORY';

export type ItemType = 'freeze' | 'clear_all' | 'heal' | 'double_score';

export interface ItemMeta {
  type: ItemType;
  label: string;
  symbol: string;
  accentColor: string;
  borderColor: string;
  bgColor: string;
  description: string;
}

export interface StageConfig {
  stage: number;
  name: string;
  difficultyLabel: string;
  baseSpeed: number; // px per second
  speedVariance: number;
  spawnIntervalMs: number;
  maxConcurrent: number;
  targetWords: number;
  itemChance: number;
  rainDensity: number;
  words: string[];
}

export interface HudSnapshot {
  stage: number;
  stageName: string;
  stageCleared: number;
  stageTarget: number;
  score: number;
  combo: number;
  maxCombo: number;
  lives: number;
  maxLives: number;
  totalCleared: number;
  totalAttempts: number;
  totalHits: number;
  freezeRemainingMs: number;
  doubleScoreRemainingMs: number;
  speedMultiplier: number;
}

export interface StageBannerInfo {
  stage: number;
  stageName: string;
  difficultyLabel: string;
  speedMultiplier: number;
}
