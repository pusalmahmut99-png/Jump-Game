import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronLeft,
  Coins,
  Heart,
  Info,
  Layers,
  Lock,
  Music,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { GameEngine } from './game/GameEngine';
import { sound } from './game/audio';
import { TRANSLATIONS } from './game/i18n';
import { CAMPAIGN_LEVELS } from './game/levels';
import type { GameSettings, HudSnapshot, Language, LevelProgress } from './game/types';

const SETTINGS_KEY = 'zipla_vadi_settings';
const PROGRESS_KEY = 'zipla_vadi_progress';

const DEFAULT_SETTINGS: GameSettings = {
  language: 'tr',
  sfxEnabled: true,
  musicEnabled: true,
  screenShake: true,
  touchSize: 'normal',
};

const DEFAULT_PROGRESS: Record<number, LevelProgress> = {
  1: { stars: 0, bestScore: 0, unlocked: true },
  2: { stars: 0, bestScore: 0, unlocked: false },
  3: { stars: 0, bestScore: 0, unlocked: false },
  4: { stars: 0, bestScore: 0, unlocked: false },
};

function loadInitialSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GameSettings>;
      return {
        language: parsed.language === 'en' ? 'en' : 'tr',
        sfxEnabled: !sound.isMuted(),
        musicEnabled: !sound.isMusicMuted(),
        screenShake: parsed.screenShake !== false,
        touchSize: parsed.touchSize === 'large' ? 'large' : 'normal',
      };
    }
  } catch {
    // ignore
  }
  return {
    ...DEFAULT_SETTINGS,
    sfxEnabled: !sound.isMuted(),
    musicEnabled: !sound.isMusicMuted(),
  };
}

function loadInitialProgress(): Record<number, LevelProgress> {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<number, LevelProgress>;
      return {
        1: { stars: parsed[1]?.stars || 0, bestScore: parsed[1]?.bestScore || 0, unlocked: true },
        2: { stars: parsed[2]?.stars || 0, bestScore: parsed[2]?.bestScore || 0, unlocked: Boolean(parsed[2]?.unlocked) },
        3: { stars: parsed[3]?.stars || 0, bestScore: parsed[3]?.bestScore || 0, unlocked: Boolean(parsed[3]?.unlocked) },
        4: { stars: parsed[4]?.stars || 0, bestScore: parsed[4]?.bestScore || 0, unlocked: Boolean(parsed[4]?.unlocked) },
      };
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_PROGRESS };
}

const INITIAL_HUD: HudSnapshot = {
  gameState: 'LOADING',
  loadProgress: 0,
  levelId: 0,
  levelProgressRatio: 0,
  score: 0,
  bestScore: 0,
  distance: 0,
  coins: 0,
  totalLevelCoins: 0,
  combo: 1,
  comboProgress: 0,
  lives: 3,
  maxLives: 3,
  dashCooldownRatio: 0,
  starTimeLeft: 0,
  jumpsRemaining: 2,
  earnedStars: 0,
  milestoneBanner: null,
};

type MenuView = 'home' | 'levels' | 'settings' | 'credits';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [settings, setSettings] = useState<GameSettings>(loadInitialSettings);
  const [progress, setProgress] = useState<Record<number, LevelProgress>>(loadInitialProgress);
  const [menuView, setMenuView] = useState<MenuView>('home');
  const [pauseSettingsOpen, setPauseSettingsOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const t = TRANSLATIONS[settings.language];

  const handleLevelComplete = useCallback((levelId: number, stars: number, score: number) => {
    setProgress((prev) => {
      const current = prev[levelId] || { stars: 0, bestScore: 0, unlocked: true };
      const next: Record<number, LevelProgress> = {
        ...prev,
        [levelId]: {
          unlocked: true,
          stars: Math.max(current.stars, stars),
          bestScore: Math.max(current.bestScore, score),
        },
      };
      if (levelId < CAMPAIGN_LEVELS.length) {
        const nextLevel = prev[levelId + 1] || { stars: 0, bestScore: 0, unlocked: false };
        next[levelId + 1] = { ...nextLevel, unlocked: true };
      }
      try {
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new GameEngine(
      container,
      (snapshot) => setHud(snapshot),
      handleLevelComplete,
    );
    engine.setScreenShake(settings.screenShake);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handleLevelComplete]);

  useEffect(() => {
    engineRef.current?.setScreenShake(settings.screenShake);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  // Keyboard controls: D = forward, A = backward, W/Space = Jump, Shift/E = Dash, S = Slam
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;

      if (e.code === 'KeyD' || e.code === 'ArrowRight') {
        e.preventDefault();
        engine.setMoveRight(true);
      } else if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
        e.preventDefault();
        engine.setMoveLeft(true);
      } else if (!e.repeat && (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW')) {
        e.preventDefault();
        if (hud.gameState === 'PLAYING') {
          engine.pressJump();
        }
      } else if (!e.repeat && (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE')) {
        e.preventDefault();
        engine.pressDash();
      } else if (!e.repeat && (e.code === 'ArrowDown' || e.code === 'KeyS')) {
        e.preventDefault();
        engine.pressSlam();
      } else if (!e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) {
        e.preventDefault();
        if (hud.gameState === 'PLAYING' || hud.gameState === 'PAUSED') {
          setPauseSettingsOpen(false);
          engine.togglePause();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;

      if (e.code === 'KeyD' || e.code === 'ArrowRight') {
        engine.setMoveRight(false);
      } else if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
        engine.setMoveLeft(false);
      } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        engine.releaseJump();
      }
    };

    const onBlur = () => {
      engineRef.current?.setMoveLeft(false);
      engineRef.current?.setMoveRight(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [hud.gameState]);

  const toggleSfx = useCallback(() => {
    const nextMuted = sound.toggleMute();
    setSettings((prev) => ({ ...prev, sfxEnabled: !nextMuted }));
  }, []);

  const toggleMusic = useCallback(() => {
    const nextMusicMuted = sound.toggleMusic();
    setSettings((prev) => ({ ...prev, musicEnabled: !nextMusicMuted }));
  }, []);

  const setLanguage = useCallback((language: Language) => {
    sound.playClick();
    setSettings((prev) => ({ ...prev, language }));
  }, []);

  const handleResetProgress = useCallback(() => {
    if (!confirmReset) {
      sound.playClick();
      setConfirmReset(true);
      return;
    }
    sound.playClick();
    setConfirmReset(false);
    const fresh: Record<number, LevelProgress> = {
      1: { stars: 0, bestScore: 0, unlocked: true },
      2: { stars: 0, bestScore: 0, unlocked: false },
      3: { stars: 0, bestScore: 0, unlocked: false },
      4: { stars: 0, bestScore: 0, unlocked: false },
    };
    setProgress(fresh);
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
    engineRef.current?.clearBestScore();
  }, [confirmReset]);

  const startLevel = useCallback((levelId: number) => {
    sound.playClick();
    setMenuView('home');
    setPauseSettingsOpen(false);
    engineRef.current?.startGame(levelId);
  }, []);

  const dashReady = hud.dashCooldownRatio <= 0.01;
  const dashSweepDeg = Math.round((1 - hud.dashCooldownRatio) * 360);
  const isLargeTouch = settings.touchSize === 'large';

  const currentLevelMeta = CAMPAIGN_LEVELS.find((l) => l.id === hud.levelId);

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden select-none bg-[#1c2e3a]">
      {/* Isolated WebGL Canvas Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Active Play / Pause Top HUD */}
      {(hud.gameState === 'PLAYING' || hud.gameState === 'PAUSED') && (
        <header className="pointer-events-none absolute top-0 left-0 right-0 z-20 flex items-start justify-between gap-2 px-3 pt-3 sm:px-6 sm:pt-4">
          {/* Left: Lives, Level / Distance & Progress */}
          <div className="flex flex-col gap-1.5 min-w-0">
            <div className="flex items-center gap-2.5 sm:gap-3 rounded-xl bg-slate-900/90 px-3 py-2 text-white shadow-sm border border-white/10">
              <div className="flex items-center gap-1" aria-label={`${hud.lives}/${hud.maxLives}`}>
                {Array.from({ length: hud.maxLives }).map((_, idx) => (
                  <Heart
                    key={idx}
                    className={`h-4 w-4 transition-transform duration-150 ${
                      idx < hud.lives
                        ? 'fill-rose-500 text-rose-400 scale-100'
                        : 'fill-slate-700 text-slate-600 scale-90'
                    }`}
                  />
                ))}
                <span className="ml-0.5 font-score text-xs font-semibold text-slate-200">
                  {hud.lives}/{hud.maxLives}
                </span>
              </div>

              <span className="text-slate-500" aria-hidden="true">·</span>

              {hud.levelId > 0 ? (
                <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-300 whitespace-nowrap">
                  <span>{t.levelLabel} {hud.levelId}</span>
                  <span className="font-score text-white">
                    %{Math.round(hud.levelProgressRatio * 100)}
                  </span>
                </div>
              ) : (
                <div className="flex items-baseline gap-1 font-score text-sm font-bold text-white">
                  <span>{hud.distance}</span>
                  <span className="text-[11px] font-medium text-sky-300">m</span>
                </div>
              )}

              {hud.combo > 1 && (
                <>
                  <span className="text-slate-500" aria-hidden="true">·</span>
                  <span className="font-score text-xs font-bold text-amber-300">
                    x{hud.combo}
                  </span>
                </>
              )}
            </div>

            {hud.levelId > 0 && (
              <div className="h-1.5 w-36 sm:w-48 overflow-hidden rounded-full bg-slate-900/75 border border-white/10">
                <div
                  className="h-full bg-emerald-400 transition-all duration-150"
                  style={{ width: `${Math.round(hud.levelProgressRatio * 100)}%` }}
                />
              </div>
            )}

            {hud.starTimeLeft > 0 && (
              <div className="flex items-center gap-1.5 self-start rounded-lg bg-amber-400 px-2.5 py-1 text-slate-950 shadow-sm">
                <Star className="h-3.5 w-3.5 fill-slate-950" />
                <span className="font-score text-xs font-bold">
                  {t.starShield} · {hud.starTimeLeft.toFixed(1)}s
                </span>
              </div>
            )}
          </div>

          {/* Right: Score & Audio/Pause Controls */}
          <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="rounded-xl bg-slate-900/90 px-3 py-1.5 sm:px-3.5 sm:py-2 text-white shadow-sm border border-white/10 text-right">
              <div className="font-score text-sm sm:text-base font-bold leading-tight text-white">
                {hud.score.toLocaleString()}
              </div>
              <div className="flex items-center justify-end gap-1.5 text-[11px] text-slate-300">
                <span className="font-score">{hud.coins} {t.coinsLabel.toLowerCase()}</span>
                {hud.levelId === 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-score hidden sm:inline">
                      {t.bestLabel} {hud.bestScore.toLocaleString()}
                    </span>
                  </>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={toggleMusic}
              aria-label={settings.musicEnabled ? t.muteMusicAria : t.unmuteMusicAria}
              className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900/90 text-white border border-white/10 shadow-sm active:scale-95 transition-transform"
            >
              <Music
                className={`h-5 w-5 ${
                  settings.musicEnabled && settings.sfxEnabled ? 'text-amber-300' : 'text-slate-500'
                }`}
              />
              {(!settings.musicEnabled || !settings.sfxEnabled) && (
                <span className="absolute h-0.5 w-6 rotate-45 rounded-full bg-slate-400" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleSfx}
              aria-label={settings.sfxEnabled ? t.muteAllAria : t.unmuteAllAria}
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900/90 text-white border border-white/10 shadow-sm active:scale-95 transition-transform"
            >
              {settings.sfxEnabled ? (
                <Volume2 className="h-5 w-5 text-sky-300" />
              ) : (
                <VolumeX className="h-5 w-5 text-slate-400" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setPauseSettingsOpen(false);
                engineRef.current?.togglePause();
              }}
              aria-label={hud.gameState === 'PAUSED' ? t.resumeAria : t.pauseAria}
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900/90 text-white border border-white/10 shadow-sm active:scale-95 transition-transform"
            >
              {hud.gameState === 'PAUSED' ? (
                <Play className="h-5 w-5 fill-emerald-400 text-emerald-400" />
              ) : (
                <Pause className="h-5 w-5 text-white" />
              )}
            </button>
          </div>
        </header>
      )}

      {/* Milestone Banner */}
      {hud.milestoneBanner && hud.gameState === 'PLAYING' && (
        <div className="pointer-events-none absolute top-20 left-1/2 z-20 -translate-x-1/2">
          <div className="rounded-xl bg-emerald-600 px-4 py-2 font-display text-sm font-bold text-white shadow-md whitespace-nowrap">
            {hud.milestoneBanner}
          </div>
        </div>
      )}

      {/* Mobile Ergonomic Bottom Thumb Controls (Left/Right D-pad + Jump/Dash/Slam) */}
      {hud.gameState === 'PLAYING' && (
        <div className="pointer-events-none fixed bottom-0 left-0 right-0 z-20 flex items-end justify-between px-3 pb-4 sm:px-7 sm:pb-6">
          {/* Bottom-Left Thumb Cluster: A (Back) and D (Forward) */}
          <div className="pointer-events-auto flex items-end gap-2">
            <button
              type="button"
              aria-label={t.btnBack}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                engineRef.current?.setMoveLeft(true);
              }}
              onPointerUp={() => engineRef.current?.setMoveLeft(false)}
              onPointerCancel={() => engineRef.current?.setMoveLeft(false)}
              onLostPointerCapture={() => engineRef.current?.setMoveLeft(false)}
              className={`flex flex-col items-center justify-center rounded-2xl bg-slate-900/88 text-white border border-white/15 shadow-lg active:scale-95 active:bg-slate-800 transition-transform touch-none ${
                isLargeTouch ? 'h-[74px] w-[74px]' : 'h-16 w-16'
              }`}
            >
              <ArrowLeft className="h-6 w-6 stroke-[2.5]" />
              <span className="text-[10px] font-bold text-slate-300">A</span>
            </button>

            <button
              type="button"
              aria-label={t.btnForward}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                engineRef.current?.setMoveRight(true);
              }}
              onPointerUp={() => engineRef.current?.setMoveRight(false)}
              onPointerCancel={() => engineRef.current?.setMoveRight(false)}
              onLostPointerCapture={() => engineRef.current?.setMoveRight(false)}
              className={`flex flex-col items-center justify-center rounded-2xl bg-slate-900/88 text-white border border-white/15 shadow-lg active:scale-95 active:bg-slate-800 transition-transform touch-none ${
                isLargeTouch ? 'h-[74px] w-[74px]' : 'h-16 w-16'
              }`}
            >
              <ArrowRight className="h-6 w-6 stroke-[2.5]" />
              <span className="text-[10px] font-bold text-slate-300">D</span>
            </button>
          </div>

          {/* Bottom-Right Thumb Cluster: Dash + Slam + Jump */}
          <div className="pointer-events-auto flex items-end gap-2">
            <button
              type="button"
              aria-label={t.btnSlam}
              onPointerDown={(e) => {
                e.stopPropagation();
                engineRef.current?.pressSlam();
              }}
              className={`flex items-center justify-center rounded-2xl bg-slate-900/88 text-slate-100 border border-white/15 shadow-lg active:scale-95 transition-transform touch-none ${
                isLargeTouch ? 'h-14 w-14' : 'h-12 w-12'
              }`}
            >
              <ArrowDown className="h-5 w-5" />
            </button>

            <button
              type="button"
              aria-label={t.btnDash}
              onPointerDown={(e) => {
                e.stopPropagation();
                engineRef.current?.pressDash();
              }}
              className={`relative flex flex-col items-center justify-center rounded-2xl font-display font-bold shadow-lg active:scale-95 transition-transform touch-none ${
                isLargeTouch ? 'h-[70px] w-[70px]' : 'h-16 w-16'
              } ${
                dashReady
                  ? 'bg-sky-500 text-slate-950 border-2 border-sky-200'
                  : 'bg-slate-900/88 text-slate-400 border border-white/15'
              }`}
            >
              {!dashReady && (
                <span
                  className="absolute inset-0 rounded-2xl opacity-25 pointer-events-none"
                  style={{
                    background: `conic-gradient(#38BDF8 ${dashSweepDeg}deg, transparent 0deg)`,
                  }}
                />
              )}
              <Zap className={`h-5 w-5 ${dashReady ? 'fill-slate-950' : 'text-slate-400'}`} />
              <span className="text-[11px] font-bold">{t.btnDash}</span>
            </button>

            <button
              type="button"
              aria-label={t.btnJump}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                engineRef.current?.pressJump();
              }}
              onPointerUp={() => engineRef.current?.releaseJump()}
              onPointerCancel={() => engineRef.current?.releaseJump()}
              onLostPointerCapture={() => engineRef.current?.releaseJump()}
              className={`flex flex-col items-center justify-center rounded-2xl bg-amber-400 text-slate-950 border-2 border-amber-200 shadow-lg active:scale-95 transition-transform touch-none ${
                isLargeTouch ? 'h-[78px] min-w-[92px] px-4' : 'h-[68px] min-w-[82px] px-3'
              }`}
            >
              <ArrowUp className="h-6 w-6 stroke-[2.75]" />
              <div className="flex items-center gap-1">
                <span className="font-display text-xs font-extrabold">{t.btnJump}</span>
                <span className="font-score text-[10px] font-bold text-slate-800">
                  {hud.jumpsRemaining}x
                </span>
              </div>
            </button>
          </div>
        </div>
      )}

      {/* Loading Screen */}
      {hud.gameState === 'LOADING' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950 px-6">
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 p-6 text-center border border-slate-800 shadow-xl">
            <h1 className="font-display text-2xl font-extrabold text-white tracking-tight">
              {t.gameTitle}
            </h1>
            <p className="mt-1.5 text-sm text-slate-300">{t.loadingModels}</p>
            <div className="mt-5 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-amber-400 transition-all duration-150"
                style={{ width: `${Math.round(hud.loadProgress * 100)}%` }}
              />
            </div>
            <div className="mt-2 font-score text-xs font-semibold text-slate-400">
              %{Math.round(hud.loadProgress * 100)}
            </div>
          </div>
        </div>
      )}

      {/* Main Menu with Scenic Internet Artwork Backdrop */}
      {hud.gameState === 'TITLE_MENU' && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center overflow-y-auto bg-[#BBE7FA] px-4 py-5">
          {/* Downloaded CC0 Internet Scenic Artwork */}
          <img
            src="/images/menu-grass.png"
            alt={t.gameTitle}
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-bottom"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/35 via-slate-950/20 to-slate-950/55" />

          {/* Top Bar: Language & Sound Controls */}
          <div className="relative z-10 mb-4 flex w-full max-w-xl items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-xl bg-slate-900/90 p-1 border border-white/15 shadow-sm">
              <button
                type="button"
                onClick={() => setLanguage('tr')}
                className={`h-9 rounded-lg px-3 text-xs font-bold transition-colors ${
                  settings.language === 'tr'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                TR
              </button>
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`h-9 rounded-lg px-3 text-xs font-bold transition-colors ${
                  settings.language === 'en'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                EN
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleMusic}
                aria-label={settings.musicEnabled ? t.muteMusicAria : t.unmuteMusicAria}
                className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900/90 text-white border border-white/15 shadow-sm active:scale-95 transition-transform"
              >
                <Music
                  className={`h-5 w-5 ${
                    settings.musicEnabled && settings.sfxEnabled ? 'text-amber-300' : 'text-slate-500'
                  }`}
                />
                {(!settings.musicEnabled || !settings.sfxEnabled) && (
                  <span className="absolute h-0.5 w-6 rotate-45 rounded-full bg-slate-400" />
                )}
              </button>

              <button
                type="button"
                onClick={toggleSfx}
                aria-label={settings.sfxEnabled ? t.muteAllAria : t.unmuteAllAria}
                className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900/90 text-white border border-white/15 shadow-sm active:scale-95 transition-transform"
              >
                {settings.sfxEnabled ? (
                  <Volume2 className="h-5 w-5 text-sky-300" />
                ) : (
                  <VolumeX className="h-5 w-5 text-slate-400" />
                )}
              </button>
            </div>
          </div>

          {/* Menu Card Container */}
          {menuView === 'home' && (
            <div className="relative z-10 w-full max-w-xl rounded-3xl bg-white/95 shadow-2xl border border-white/80 overflow-hidden">
              {/* Scenic Hero Artwork Banner */}
              <div className="relative h-36 sm:h-44 w-full overflow-hidden bg-sky-200">
                <img
                  src="/images/menu-grass.png"
                  alt={t.gameTitle}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/25 to-transparent" />
                <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-sky-200">
                      2D GLB Platform · {CAMPAIGN_LEVELS.length} {t.levelsButton}
                    </div>
                    <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
                      {t.gameTitle}
                    </h1>
                  </div>
                  {hud.bestScore > 0 && (
                    <div className="text-right shrink-0">
                      <div className="text-[11px] font-medium text-slate-300">{t.bestLabel}</div>
                      <div className="font-score text-lg font-bold text-amber-300">
                        {hud.bestScore.toLocaleString()}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="p-5 sm:p-6">
                <p className="text-sm text-slate-600 leading-relaxed">{t.gameSubtitle}</p>

                {/* Primary Actions: Levels + Endless */}
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setMenuView('levels');
                    }}
                    className="flex h-12 items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 font-display text-base font-bold text-white shadow-md hover:bg-slate-800 active:scale-[0.98] transition-all"
                  >
                    <Layers className="h-5 w-5 text-amber-400" />
                    <span>{t.levelsButton}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => startLevel(0)}
                    className="flex h-12 items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 font-display text-base font-extrabold text-slate-950 shadow-sm hover:bg-amber-300 active:scale-[0.98] transition-all"
                  >
                    <Play className="h-5 w-5 fill-slate-950" />
                    <span>{t.playEndless}</span>
                  </button>
                </div>

                {/* Controls Reference */}
                <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-2 border-y border-slate-100 py-3.5 text-xs text-slate-700">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{t.ctrlMove}</span>
                    <span className="font-score text-slate-500">{t.ctrlMoveKeys}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{t.ctrlJump}</span>
                    <span className="font-score text-slate-500">{t.ctrlJumpKeys}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{t.ctrlDash}</span>
                    <span className="font-score text-slate-500">{t.ctrlDashKeys}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{t.ctrlSlam}</span>
                    <span className="font-score text-slate-500">{t.ctrlSlamKeys}</span>
                  </div>
                </div>

                {/* Secondary Actions: Settings & Credits */}
                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setConfirmReset(false);
                      setMenuView('settings');
                    }}
                    className="flex h-11 items-center justify-center gap-2 rounded-xl bg-slate-100 px-4 text-sm font-semibold text-slate-800 hover:bg-slate-200 active:scale-[0.98] transition-all"
                  >
                    <Settings className="h-4 w-4 text-slate-600" />
                    <span>{t.settingsButton}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setMenuView('credits');
                    }}
                    className="flex h-11 items-center justify-center gap-2 rounded-xl bg-slate-100 px-4 text-sm font-semibold text-slate-800 hover:bg-slate-200 active:scale-[0.98] transition-all"
                  >
                    <Info className="h-4 w-4 text-slate-600" />
                    <span>{t.creditsButton}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Levels Selection View */}
          {menuView === 'levels' && (
            <div className="relative z-10 w-full max-w-xl rounded-3xl bg-white/95 p-5 sm:p-6 shadow-2xl border border-white/80">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-extrabold text-slate-900">
                    {t.levelsTitle}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600">{t.levelsSubtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setMenuView('home');
                  }}
                  className="flex h-11 items-center gap-1 rounded-xl bg-slate-100 px-3.5 text-xs font-bold text-slate-800 hover:bg-slate-200 shrink-0"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>{t.backBtn}</span>
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {CAMPAIGN_LEVELS.map((lvl) => {
                  const prog = progress[lvl.id] || { stars: 0, bestScore: 0, unlocked: lvl.id === 1 };
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      disabled={!prog.unlocked}
                      onClick={() => startLevel(lvl.id)}
                      className={`group text-left rounded-2xl border overflow-hidden transition-all ${
                        prog.unlocked
                          ? 'bg-white border-slate-200 hover:border-slate-400 shadow-sm active:scale-[0.98]'
                          : 'bg-slate-100 border-slate-200 opacity-70 cursor-not-allowed'
                      }`}
                    >
                      <div className="relative h-24 w-full overflow-hidden bg-slate-200">
                        <img
                          src={lvl.image}
                          alt={lvl.title[settings.language]}
                          referrerPolicy="no-referrer"
                          className={`h-full w-full object-cover object-bottom ${
                            !prog.unlocked ? 'grayscale' : ''
                          }`}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent" />
                        <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between text-white">
                          <span className="font-display text-sm font-bold">
                            {lvl.id}. {lvl.title[settings.language]}
                          </span>
                          <span className="text-[11px] font-semibold text-amber-300">
                            {lvl.difficulty[settings.language]}
                          </span>
                        </div>
                      </div>

                      <div className="p-3">
                        <p className="text-xs text-slate-600 line-clamp-1">
                          {lvl.subtitle[settings.language]}
                        </p>
                        <div className="mt-2.5 flex items-center justify-between">
                          <div className="flex items-center gap-1">
                            {[1, 2, 3].map((s) => (
                              <Star
                                key={s}
                                className={`h-4 w-4 ${
                                  s <= prog.stars
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'fill-slate-200 text-slate-300'
                                }`}
                              />
                            ))}
                          </div>
                          {prog.unlocked ? (
                            <span className="text-xs font-bold text-slate-900">
                              {t.playLevelBtn} →
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-xs font-semibold text-slate-500">
                              <Lock className="h-3.5 w-3.5" />
                              {t.lockedText}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Settings View */}
          {menuView === 'settings' && (
            <div className="relative z-10 w-full max-w-md rounded-3xl bg-white/95 p-5 sm:p-6 shadow-2xl border border-white/80">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-extrabold text-slate-900">
                  {t.settingsTitle}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setMenuView('home');
                  }}
                  className="flex h-11 items-center gap-1 rounded-xl bg-slate-100 px-3.5 text-xs font-bold text-slate-800 hover:bg-slate-200"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>{t.backBtn}</span>
                </button>
              </div>

              <div className="mt-4 divide-y divide-slate-100 text-sm">
                <div className="flex items-center justify-between py-3">
                  <span className="font-semibold text-slate-900">{t.languageLabel}</span>
                  <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                    <button
                      type="button"
                      onClick={() => setLanguage('tr')}
                      className={`h-8 rounded-md px-3 text-xs font-bold ${
                        settings.language === 'tr' ? 'bg-slate-900 text-white' : 'text-slate-600'
                      }`}
                    >
                      Türkçe
                    </button>
                    <button
                      type="button"
                      onClick={() => setLanguage('en')}
                      className={`h-8 rounded-md px-3 text-xs font-bold ${
                        settings.language === 'en' ? 'bg-slate-900 text-white' : 'text-slate-600'
                      }`}
                    >
                      English
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between py-3">
                  <span className="font-semibold text-slate-900">{t.sfxLabel}</span>
                  <button
                    type="button"
                    onClick={toggleSfx}
                    className={`h-9 min-w-[76px] rounded-lg px-3 text-xs font-bold transition-colors ${
                      settings.sfxEnabled
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {settings.sfxEnabled ? t.onText : t.offText}
                  </button>
                </div>

                <div className="flex items-center justify-between py-3">
                  <span className="font-semibold text-slate-900">{t.musicLabel}</span>
                  <button
                    type="button"
                    onClick={toggleMusic}
                    className={`h-9 min-w-[76px] rounded-lg px-3 text-xs font-bold transition-colors ${
                      settings.musicEnabled
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {settings.musicEnabled ? t.onText : t.offText}
                  </button>
                </div>

                <div className="flex items-center justify-between py-3">
                  <span className="font-semibold text-slate-900">{t.shakeLabel}</span>
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setSettings((p) => ({ ...p, screenShake: !p.screenShake }));
                    }}
                    className={`h-9 min-w-[76px] rounded-lg px-3 text-xs font-bold transition-colors ${
                      settings.screenShake
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {settings.screenShake ? t.onText : t.offText}
                  </button>
                </div>

                <div className="flex items-center justify-between py-3">
                  <span className="font-semibold text-slate-900">{t.touchSizeLabel}</span>
                  <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                    <button
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        setSettings((p) => ({ ...p, touchSize: 'normal' }));
                      }}
                      className={`h-8 rounded-md px-2.5 text-xs font-bold ${
                        settings.touchSize === 'normal' ? 'bg-slate-900 text-white' : 'text-slate-600'
                      }`}
                    >
                      {t.touchNormal}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        setSettings((p) => ({ ...p, touchSize: 'large' }));
                      }}
                      className={`h-8 rounded-md px-2.5 text-xs font-bold ${
                        settings.touchSize === 'large' ? 'bg-slate-900 text-white' : 'text-slate-600'
                      }`}
                    >
                      {t.touchLarge}
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleResetProgress}
                className={`mt-4 flex h-11 w-full items-center justify-center rounded-xl px-4 text-xs font-bold transition-colors ${
                  confirmReset
                    ? 'bg-rose-600 text-white'
                    : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                }`}
              >
                {confirmReset ? t.resetConfirmBtn : t.resetProgressBtn}
              </button>
            </div>
          )}

          {/* Credits View */}
          {menuView === 'credits' && (
            <div className="relative z-10 w-full max-w-md rounded-3xl bg-white/95 p-5 sm:p-6 shadow-2xl border border-white/80">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-extrabold text-slate-900">
                  {t.creditsTitle}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setMenuView('home');
                  }}
                  className="flex h-11 items-center gap-1 rounded-xl bg-slate-100 px-3.5 text-xs font-bold text-slate-800 hover:bg-slate-200"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>{t.backBtn}</span>
                </button>
              </div>

              <div className="mt-4 divide-y divide-slate-100 text-sm">
                <div className="py-3">
                  <div className="text-xs font-medium text-slate-500">{t.creditsRoleDesign}</div>
                  <div className="mt-0.5 font-semibold text-slate-900">{t.creditsDescDesign}</div>
                </div>
                <div className="py-3">
                  <div className="text-xs font-medium text-slate-500">{t.creditsRoleModels}</div>
                  <div className="mt-0.5 font-semibold text-slate-900">{t.creditsDescModels}</div>
                </div>
                <div className="py-3">
                  <div className="text-xs font-medium text-slate-500">{t.creditsRoleArt}</div>
                  <div className="mt-0.5 font-semibold text-slate-900">{t.creditsDescArt}</div>
                </div>
                <div className="py-3">
                  <div className="text-xs font-medium text-slate-500">{t.creditsRoleMusic}</div>
                  <div className="mt-0.5 font-semibold text-slate-900">{t.creditsDescMusic}</div>
                </div>
                <div className="py-3">
                  <div className="text-xs font-medium text-slate-500">{t.creditsRoleTech}</div>
                  <div className="mt-0.5 font-semibold text-slate-900">{t.creditsDescTech}</div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Pause Modal (with quick Settings access) */}
      {hud.gameState === 'PAUSED' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/65 px-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl border border-slate-200">
            {!pauseSettingsOpen ? (
              <div className="text-center">
                <h2 className="font-display text-2xl font-extrabold text-slate-900">
                  {t.pausedTitle}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {currentLevelMeta
                    ? `${t.levelLabel} ${currentLevelMeta.id}: ${currentLevelMeta.title[settings.language]}`
                    : t.endlessLabel}{' '}
                  · {hud.score.toLocaleString()}
                </p>

                <div className="mt-6 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      engineRef.current?.togglePause();
                    }}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 font-display text-sm font-bold text-white hover:bg-slate-800 active:scale-[0.98] transition-all"
                  >
                    <Play className="h-4 w-4 fill-white" />
                    <span>{t.resumeBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setPauseSettingsOpen(true);
                    }}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-100 font-display text-sm font-semibold text-slate-800 hover:bg-slate-200 transition-colors"
                  >
                    <Settings className="h-4 w-4" />
                    <span>{t.settingsButton}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => startLevel(hud.levelId)}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-100 font-display text-sm font-semibold text-slate-800 hover:bg-slate-200 transition-colors"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>{t.restartBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setMenuView('home');
                      engineRef.current?.returnToMenu();
                    }}
                    className="flex h-11 w-full items-center justify-center rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
                  >
                    {t.mainMenuBtn}
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-xl font-extrabold text-slate-900">
                    {t.settingsTitle}
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setPauseSettingsOpen(false);
                    }}
                    className="h-9 rounded-lg bg-slate-100 px-3 text-xs font-bold text-slate-800"
                  >
                    {t.closeBtn}
                  </button>
                </div>
                <div className="mt-4 divide-y divide-slate-100 text-sm">
                  <div className="flex items-center justify-between py-2.5">
                    <span className="font-semibold">{t.languageLabel}</span>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => setLanguage('tr')}
                        className={`h-8 rounded-md px-2.5 text-xs font-bold ${
                          settings.language === 'tr' ? 'bg-slate-900 text-white' : 'bg-slate-100'
                        }`}
                      >
                        TR
                      </button>
                      <button
                        type="button"
                        onClick={() => setLanguage('en')}
                        className={`h-8 rounded-md px-2.5 text-xs font-bold ${
                          settings.language === 'en' ? 'bg-slate-900 text-white' : 'bg-slate-100'
                        }`}
                      >
                        EN
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <span className="font-semibold">{t.sfxLabel}</span>
                    <button
                      type="button"
                      onClick={toggleSfx}
                      className={`h-8 rounded-md px-3 text-xs font-bold ${
                        settings.sfxEnabled ? 'bg-emerald-600 text-white' : 'bg-slate-200'
                      }`}
                    >
                      {settings.sfxEnabled ? t.onText : t.offText}
                    </button>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <span className="font-semibold">{t.musicLabel}</span>
                    <button
                      type="button"
                      onClick={toggleMusic}
                      className={`h-8 rounded-md px-3 text-xs font-bold ${
                        settings.musicEnabled ? 'bg-emerald-600 text-white' : 'bg-slate-200'
                      }`}
                    >
                      {settings.musicEnabled ? t.onText : t.offText}
                    </button>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <span className="font-semibold">{t.touchSizeLabel}</span>
                    <button
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        setSettings((p) => ({
                          ...p,
                          touchSize: p.touchSize === 'normal' ? 'large' : 'normal',
                        }));
                      }}
                      className="h-8 rounded-md bg-slate-900 px-3 text-xs font-bold text-white"
                    >
                      {settings.touchSize === 'large' ? t.touchLarge : t.touchNormal}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Level Complete Modal */}
      {hud.gameState === 'LEVEL_COMPLETE' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/65 px-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 text-center">
            <div className="text-xs font-semibold text-emerald-600">
              {currentLevelMeta
                ? `${t.levelLabel} ${currentLevelMeta.id} · ${currentLevelMeta.title[settings.language]}`
                : ''}
            </div>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-slate-900">
              {t.levelCompleteTitle}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">{t.levelClearedSub}</p>

            {/* 1..3 Stars */}
            <div className="mt-4 flex items-center justify-center gap-2">
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  className={`h-9 w-9 ${
                    s <= hud.earnedStars
                      ? 'fill-amber-400 text-amber-400'
                      : 'fill-slate-100 text-slate-300'
                  }`}
                />
              ))}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 border-y border-slate-100 py-3.5">
              <div>
                <div className="text-[11px] font-medium text-slate-500">{t.scoreLabel}</div>
                <div className="font-score text-lg font-bold text-slate-900">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-500">{t.coinsLabel}</div>
                <div className="font-score text-lg font-bold text-slate-900">
                  {hud.coins}/{hud.totalLevelCoins}
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2.5">
              {hud.levelId < CAMPAIGN_LEVELS.length && (
                <button
                  type="button"
                  onClick={() => startLevel(hud.levelId + 1)}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 font-display text-base font-bold text-white shadow-md hover:bg-emerald-500 active:scale-[0.98] transition-all"
                >
                  <Play className="h-4 w-4 fill-white" />
                  <span>{t.nextLevelBtn}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => startLevel(hud.levelId)}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 font-display text-sm font-bold text-white hover:bg-slate-800"
              >
                <RotateCcw className="h-4 w-4" />
                <span>{t.playAgainBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setMenuView('home');
                  engineRef.current?.returnToMenu();
                }}
                className="flex h-11 w-full items-center justify-center rounded-xl bg-slate-100 text-sm font-semibold text-slate-700 hover:bg-slate-200"
              >
                {t.mainMenuBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Over Modal */}
      {hud.gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/65 px-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>{t.runFinished}</span>
              {hud.levelId === 0 && hud.score > 0 && hud.score >= hud.bestScore && (
                <span className="font-bold text-amber-600">{t.newRecord}</span>
              )}
            </div>

            <h2 className="mt-1 font-display text-2xl font-extrabold text-slate-900">
              {t.gameOverTitle}
            </h2>

            <div className="mt-4 grid grid-cols-3 gap-2.5 border-y border-slate-100 py-4 text-center">
              <div>
                <div className="text-[11px] font-medium text-slate-500">{t.scoreLabel}</div>
                <div className="mt-0.5 font-score text-lg font-bold text-slate-900">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-500">{t.distanceLabel}</div>
                <div className="mt-0.5 font-score text-lg font-bold text-slate-900">
                  {hud.distance} m
                </div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-500 flex items-center justify-center gap-1">
                  <Coins className="h-3 w-3 text-amber-500" />
                  {t.coinsLabel}
                </div>
                <div className="mt-0.5 font-score text-lg font-bold text-slate-900">
                  {hud.coins}
                </div>
              </div>
            </div>

            {hud.levelId === 0 && (
              <div className="mt-3 flex items-center justify-between text-xs text-slate-600">
                <span className="flex items-center gap-1.5 font-medium">
                  <Trophy className="h-3.5 w-3.5 text-amber-500" />
                  {t.bestLabel}
                </span>
                <span className="font-score font-bold text-slate-900">
                  {hud.bestScore.toLocaleString()}
                </span>
              </div>
            )}

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => startLevel(hud.levelId)}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 font-display text-base font-bold text-white shadow-md hover:bg-slate-800 active:scale-[0.98] transition-all"
              >
                <RotateCcw className="h-4 w-4" />
                <span>{t.playAgainBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setMenuView('home');
                  engineRef.current?.returnToMenu();
                }}
                className="flex h-11 w-full items-center justify-center rounded-xl bg-slate-100 text-sm font-semibold text-slate-700 hover:bg-slate-200 transition-colors"
              >
                {t.mainMenuBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
