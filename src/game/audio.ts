const MUTE_STORAGE_KEY = 'zipla_vadi_muted';
const MUSIC_MUTE_STORAGE_KEY = 'zipla_vadi_music_muted';

export type SoundKey =
  | 'jump'
  | 'doubleJump'
  | 'dash'
  | 'land'
  | 'step'
  | 'coin'
  | 'jewel'
  | 'star'
  | 'heart'
  | 'spring'
  | 'smash'
  | 'hurt'
  | 'milestone'
  | 'gameover'
  | 'click'
  | 'bgm';

const SOUND_URLS: Record<SoundKey, string> = {
  jump: '/sounds/jump.mp3',
  doubleJump: '/sounds/double-jump.mp3',
  dash: '/sounds/dash.mp3',
  land: '/sounds/land.mp3',
  step: '/sounds/step.mp3',
  coin: '/sounds/coin.mp3',
  jewel: '/sounds/jewel.mp3',
  star: '/sounds/star.mp3',
  heart: '/sounds/heart.mp3',
  spring: '/sounds/spring.mp3',
  smash: '/sounds/smash.mp3',
  hurt: '/sounds/hurt.mp3',
  milestone: '/sounds/milestone.mp3',
  gameover: '/sounds/gameover.mp3',
  click: '/sounds/click.mp3',
  bgm: '/sounds/bgm.mp3',
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private buffers = new Map<SoundKey, AudioBuffer>();
  private rawArrays = new Map<SoundKey, ArrayBuffer>();
  private preloadStarted = false;
  private decodingPromise: Promise<void> | null = null;

  private bgmSource: AudioBufferSourceNode | null = null;
  private bgmWanted = false;
  private bgmPaused = false;

  private muted = false;
  private musicMuted = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_STORAGE_KEY) === '1';
      this.musicMuted = localStorage.getItem(MUSIC_MUTE_STORAGE_KEY) === '1';
    } catch {
      this.muted = false;
      this.musicMuted = false;
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.muted ? 0 : 1;
      this.sfxGain.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.muted || this.musicMuted ? 0 : 0.24;
      this.bgmGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public async preload(): Promise<void> {
    if (this.preloadStarted) return;
    this.preloadStarted = true;

    const entries = Object.entries(SOUND_URLS) as [SoundKey, string][];
    await Promise.all(
      entries.map(async ([key, url]) => {
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const arrayBuf = await res.arrayBuffer();
          this.rawArrays.set(key, arrayBuf);
          if (this.ctx) {
            await this.decodeSingle(key, arrayBuf);
          }
        } catch {
          // ignore network errors; fallback tone remains available
        }
      }),
    );
  }

  private async decodeSingle(key: SoundKey, arrayBuf: ArrayBuffer): Promise<void> {
    const ctx = this.ctx;
    if (!ctx || this.buffers.has(key)) return;
    try {
      const copy = arrayBuf.slice(0);
      const decoded = await ctx.decodeAudioData(copy);
      this.buffers.set(key, decoded);
    } catch {
      // ignore decode error
    }
  }

  private async decodeAllPending(): Promise<void> {
    if (!this.ctx) return;
    if (this.decodingPromise) {
      await this.decodingPromise;
      return;
    }
    this.decodingPromise = (async () => {
      const entries = Array.from(this.rawArrays.entries());
      await Promise.all(entries.map(([key, buf]) => this.decodeSingle(key, buf)));
      if (this.bgmWanted && !this.bgmPaused && !this.bgmSource && this.buffers.has('bgm')) {
        this.launchBgmNode();
      }
    })();
    try {
      await this.decodingPromise;
    } finally {
      this.decodingPromise = null;
    }
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!this.preloadStarted) {
      void this.preload();
    }
    void this.decodeAllPending();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isMusicMuted(): boolean {
    return this.musicMuted;
  }

  private syncGains(): void {
    const now = this.ctx?.currentTime ?? 0;
    if (this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(this.muted ? 0 : 1, now, 0.02);
    }
    if (this.bgmGain) {
      const target = this.muted || this.musicMuted || this.bgmPaused ? 0 : 0.24;
      this.bgmGain.gain.setTargetAtTime(target, now, 0.05);
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_STORAGE_KEY, this.muted ? '1' : '0');
    } catch {
      // ignore
    }
    this.syncGains();
    if (!this.muted) {
      this.unlock();
      this.playClick();
    }
    return this.muted;
  }

  public toggleMusic(): boolean {
    this.musicMuted = !this.musicMuted;
    try {
      localStorage.setItem(MUSIC_MUTE_STORAGE_KEY, this.musicMuted ? '1' : '0');
    } catch {
      // ignore
    }
    this.syncGains();
    if (!this.musicMuted && this.bgmWanted && !this.bgmSource) {
      this.unlock();
      this.launchBgmNode();
    }
    this.playClick();
    return this.musicMuted;
  }

  private launchBgmNode(): void {
    const ctx = this.ctx;
    const gain = this.bgmGain;
    const buffer = this.buffers.get('bgm');
    if (!ctx || !gain || !buffer) return;

    this.stopBgmNode();
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.connect(gain);
    src.start(0);
    this.bgmSource = src;
    this.syncGains();
  }

  private stopBgmNode(): void {
    if (this.bgmSource) {
      try {
        this.bgmSource.stop();
        this.bgmSource.disconnect();
      } catch {
        // already stopped
      }
      this.bgmSource = null;
    }
  }

  public startBgm(): void {
    this.bgmWanted = true;
    this.bgmPaused = false;
    this.unlock();
    if (this.buffers.has('bgm') && !this.bgmSource) {
      this.launchBgmNode();
    }
    this.syncGains();
  }

  public pauseBgm(): void {
    this.bgmPaused = true;
    this.syncGains();
  }

  public resumeBgm(): void {
    this.bgmPaused = false;
    if (this.bgmWanted && !this.bgmSource && this.buffers.has('bgm')) {
      this.launchBgmNode();
    }
    this.syncGains();
  }

  public stopBgm(): void {
    this.bgmWanted = false;
    this.bgmPaused = false;
    this.stopBgmNode();
  }

  private playSample(key: SoundKey, volume = 0.7, rate = 1.0): boolean {
    if (this.muted) return true;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return false;
    const buffer = this.buffers.get(key);
    if (!buffer) {
      void this.decodeAllPending();
      return false;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;

    const gain = ctx.createGain();
    gain.gain.value = volume;

    src.connect(gain);
    gain.connect(this.sfxGain);
    src.start(0);
    return true;
  }

  private fallbackTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
  ): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.015, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick(): void {
    if (!this.playSample('click', 0.45, 1.0)) {
      this.fallbackTone(620, 740, 0.05, 'sine', 0.08);
    }
  }

  public playJump(): void {
    if (!this.playSample('jump', 0.58, 0.98 + Math.random() * 0.06)) {
      this.fallbackTone(260, 520, 0.13, 'sine', 0.14);
    }
  }

  public playDoubleJump(): void {
    if (!this.playSample('doubleJump', 0.55, 1.04)) {
      this.fallbackTone(420, 780, 0.14, 'triangle', 0.13);
    }
  }

  public playDash(): void {
    if (!this.playSample('dash', 0.6, 1.05)) {
      this.fallbackTone(540, 180, 0.16, 'sawtooth', 0.09);
    }
  }

  public playLand(): void {
    if (!this.playSample('land', 0.48, 0.95 + Math.random() * 0.1)) {
      this.fallbackTone(130, 75, 0.07, 'triangle', 0.08);
    }
  }

  public playStep(): void {
    this.playSample('step', 0.2, 0.92 + Math.random() * 0.16);
  }

  public playCoin(combo: number): void {
    const pitch = Math.min(1.36, 0.98 + (combo - 1) * 0.055);
    if (!this.playSample('coin', 0.55, pitch)) {
      this.fallbackTone(523.25 * pitch, 783.99 * pitch, 0.09, 'sine', 0.12);
    }
  }

  public playJewel(): void {
    if (!this.playSample('jewel', 0.65, 1.0)) {
      this.fallbackTone(659.25, 1174.66, 0.16, 'triangle', 0.13);
    }
  }

  public playStar(): void {
    if (!this.playSample('star', 0.68, 1.0)) {
      this.fallbackTone(523.25, 1046.5, 0.22, 'triangle', 0.12);
    }
  }

  public playHeart(): void {
    if (!this.playSample('heart', 0.62, 1.0)) {
      this.fallbackTone(440, 659.25, 0.16, 'sine', 0.12);
    }
  }

  public playSpring(): void {
    if (!this.playSample('spring', 0.64, 1.0)) {
      this.fallbackTone(220, 880, 0.22, 'triangle', 0.15);
    }
  }

  public playSmash(): void {
    if (!this.playSample('smash', 0.65, 0.94 + Math.random() * 0.12)) {
      this.fallbackTone(180, 65, 0.13, 'square', 0.11);
    }
  }

  public playHurt(): void {
    if (!this.playSample('hurt', 0.7, 1.0)) {
      this.fallbackTone(240, 95, 0.22, 'sawtooth', 0.14);
    }
  }

  public playMilestone(): void {
    if (!this.playSample('milestone', 0.65, 1.0)) {
      this.fallbackTone(523.25, 1046.5, 0.25, 'triangle', 0.1);
    }
  }

  public playGameOver(): void {
    if (!this.playSample('gameover', 0.68, 1.0)) {
      this.fallbackTone(392, 196, 0.28, 'triangle', 0.12);
    }
  }
}

export const sound = new SoundEngine();
