import type * as THREE from 'three';

export type GameState =
  | 'LOADING'
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'LEVEL_COMPLETE'
  | 'GAME_OVER';

export type Language = 'tr' | 'en';

export type TouchSize = 'normal' | 'large';

export interface GameSettings {
  language: Language;
  sfxEnabled: boolean;
  musicEnabled: boolean;
  screenShake: boolean;
  touchSize: TouchSize;
}

export interface LevelProgress {
  stars: number; // 0..3
  bestScore: number;
  unlocked: boolean;
}

export interface HudSnapshot {
  gameState: GameState;
  loadProgress: number;
  levelId: number; // 0 = Endless, 1..4 = Campaign Levels
  levelProgressRatio: number; // 0..1 for levels
  score: number;
  bestScore: number;
  distance: number;
  coins: number;
  totalLevelCoins: number;
  combo: number;
  comboProgress: number;
  lives: number;
  maxLives: number;
  dashCooldownRatio: number;
  starTimeLeft: number;
  jumpsRemaining: number;
  earnedStars: number;
  milestoneBanner: string | null;
}

export type PlatformKind = 'grass' | 'grass-long' | 'grass-large' | 'moving';

export interface PlatformEntity {
  id: number;
  kind: PlatformKind;
  mesh: THREE.Object3D;
  x: number;
  y: number;
  baseY: number;
  baseX: number;
  width: number;
  height: number;
  moveAxis?: 'x' | 'y';
  moveAmp?: number;
  moveSpeed?: number;
  movePhase?: number;
  prevX: number;
  prevY: number;
}

export type CollectibleKind = 'coin' | 'jewel' | 'star' | 'heart' | 'crate' | 'flag' | 'goal';

export interface CollectibleEntity {
  id: number;
  kind: CollectibleKind;
  mesh: THREE.Object3D;
  x: number;
  y: number;
  baseY: number;
  radius: number;
  collected: boolean;
  phase: number;
}

export type HazardKind = 'saw' | 'spike-block' | 'trap-spikes' | 'spring';

export interface HazardEntity {
  id: number;
  kind: HazardKind;
  mesh: THREE.Object3D;
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  width: number;
  height: number;
  patrolAmp?: number;
  patrolSpeed?: number;
  phase: number;
  triggeredAt?: number;
  spikesChild?: THREE.Object3D;
}

export interface DecorEntity {
  id: number;
  mesh: THREE.Object3D;
  x: number;
  parallax: number;
  baseX: number;
}
