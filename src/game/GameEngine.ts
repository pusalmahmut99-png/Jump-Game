import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadAllGameAssets, type LoadedAssets } from './assets';
import { sound } from './audio';
import { CAMPAIGN_LEVELS } from './levels';
import type {
  CollectibleEntity,
  DecorEntity,
  GameState,
  HazardEntity,
  HudSnapshot,
  PlatformEntity,
} from './types';
import { WorldGenerator } from './worldGen';

const BEST_SCORE_KEY = 'zipla_vadi_best_score';

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  active: boolean;
  gravity: number;
  baseScale: number;
}

function createSkyTexture(top = '#439FE0', mid = '#8FD0F5', bottom = '#E8F7FD'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, top);
  grad.addColorStop(0.55, mid);
  grad.addColorStop(1.0, bottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class GameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onLevelCompleteCallback?: (levelId: number, stars: number, score: number) => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private keyLight: THREE.DirectionalLight;
  private envTexture: THREE.Texture;
  private skyTexture: THREE.CanvasTexture;
  private isSoftwareGl: boolean;

  private assets: LoadedAssets | null = null;
  private worldGen: WorldGenerator | null = null;

  private platforms: PlatformEntity[] = [];
  private collectibles: CollectibleEntity[] = [];
  private hazards: HazardEntity[] = [];
  private decors: DecorEntity[] = [];
  private particles: Particle[] = [];

  // Player rig & animation
  private playerRoot = new THREE.Group();
  private playerVisual = new THREE.Group();
  private contactShadow: THREE.Mesh;
  private mixer: THREE.AnimationMixer | null = null;
  private actions: Record<string, THREE.AnimationAction> = {};
  private currentAnim = '';

  // Manual directional input state (D = right/forward, A = left/backward)
  private moveLeftHeld = false;
  private moveRightHeld = false;
  private facing: 1 | -1 = 1;

  // Physics & player state
  private px = 0;
  private py = 0;
  private vx = 0;
  private vy = 0;
  private grounded = false;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private jumpsRemaining = 2;
  private dashTimer = 0;
  private dashCooldown = 0;
  private invulnTimer = 0;
  private starTimer = 0;
  private squashX = 1;
  private squashY = 1;
  private spinAngle = 0;
  private runDustTimer = 0;

  // Game & level metrics
  private gameState: GameState = 'LOADING';
  private loadProgress = 0;
  private levelId = 0; // 0 = Endless, 1..4 = Campaign Levels
  private goalX = 0;
  private totalLevelCoins = 0;
  private earnedStars = 0;
  private score = 0;
  private bestScore = 0;
  private distance = 0;
  private maxReachedX = 0;
  private startX = 0;
  private coins = 0;
  private combo = 1;
  private comboTimer = 0;
  private lives = 3;
  private readonly maxLives = 3;
  private milestoneBanner: string | null = null;
  private milestoneBannerTimer = 0;
  private lastFlagDistance = 0;
  private screenShakeEnabled = true;

  // World streaming & camera
  private generatedUntilX = 0;
  private lastEndY = 0;
  private camX = 2.2;
  private camY = 1.6;
  private shakeTimer = 0;
  private shakeAmp = 0;
  private frustumWidth = 12;
  private frustumHeight = 9.5;
  private elapsed = 0;
  private lastHudPush = 0;

  // Loop management
  private frameId = 0;
  private lastTime = 0;
  private disposed = false;

  private particleGeo = new THREE.IcosahedronGeometry(0.11, 0);

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onLevelComplete?: (levelId: number, stars: number, score: number) => void,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onLevelCompleteCallback = onLevelComplete;
    this.isSoftwareGl = detectSoftwareGl();

    try {
      const saved = localStorage.getItem(BEST_SCORE_KEY);
      if (saved) this.bestScore = parseInt(saved, 10) || 0;
    } catch {
      this.bestScore = 0;
    }

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.skyTexture = createSkyTexture();
    this.scene.background = this.skyTexture;
    this.scene.fog = new THREE.Fog('#B7E3FA', 18, 42);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    this.camera = new THREE.OrthographicCamera(-6, 6, 5, -5, 0.1, 80);
    this.camera.position.set(2.2, 1.6, 22);
    this.camera.lookAt(2.2, 1.6, 0);

    const hemi = new THREE.HemisphereLight('#C6EBFF', '#47683E', 0.98);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight('#FFF4DE', 1.85);
    this.keyLight.position.set(8, 14, 10);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 40;
    const d = 14;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    const rimLight = new THREE.DirectionalLight('#CBEAFF', 0.6);
    rimLight.position.set(-8, 6, -6);
    this.scene.add(rimLight);

    const shadowTex = createContactShadowTexture();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    });
    this.contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.55), shadowMat);
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.renderOrder = 2;
    this.scene.add(this.contactShadow);

    this.playerRoot.add(this.playerVisual);
    this.scene.add(this.playerRoot);

    this.initParticles();
    this.handleResize();
    window.addEventListener('resize', this.handleResize);

    this.pushHud(true);
    this.bootstrap();
  }

  public setScreenShake(enabled: boolean): void {
    this.screenShakeEnabled = enabled;
  }

  public clearBestScore(): void {
    this.bestScore = 0;
    try {
      localStorage.removeItem(BEST_SCORE_KEY);
    } catch {
      // ignore
    }
    this.pushHud(true);
  }

  private applySkyTheme(levelId: number): void {
    const meta = CAMPAIGN_LEVELS.find((l) => l.id === levelId);
    const top = meta?.skyTop ?? '#439FE0';
    const mid = meta?.skyMid ?? '#8FD0F5';
    const bottom = meta?.skyBottom ?? '#E8F7FD';
    const fog = meta?.fogColor ?? '#B7E3FA';

    this.skyTexture.dispose();
    this.skyTexture = createSkyTexture(top, mid, bottom);
    this.scene.background = this.skyTexture;
    this.scene.fog = new THREE.Fog(fog, 18, 42);
  }

  private initParticles(): void {
    for (let i = 0; i < 48; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: '#ffffff',
        roughness: 0.4,
        metalness: 0.1,
      });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
        active: false,
        gravity: -9,
        baseScale: 1,
      });
    }
  }

  private emitParticles(
    x: number,
    y: number,
    colorHex: string,
    count: number,
    speed: number,
    scale = 1,
    gravity = -10,
  ): void {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.28 + Math.random() * 0.26;
      p.gravity = gravity;
      p.baseScale = scale * (0.75 + Math.random() * 0.55);

      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.45 + Math.random() * 0.75);
      p.vx = Math.cos(angle) * spd;
      p.vy = Math.sin(angle) * spd + speed * 0.35;
      p.vz = (Math.random() - 0.5) * 1.4;

      p.mesh.position.set(x, y, 0.2);
      p.mesh.scale.setScalar(p.baseScale);
      (p.mesh.material as THREE.MeshStandardMaterial).color.set(colorHex);
      p.mesh.visible = true;
      spawned++;
    }
  }

  private async bootstrap(): Promise<void> {
    try {
      const [assets] = await Promise.all([
        loadAllGameAssets((progress) => {
          if (this.disposed) return;
          this.loadProgress = progress;
          this.pushHud(true);
        }),
        sound.preload(),
      ]);
      if (this.disposed) return;

      this.assets = assets;
      this.worldGen = new WorldGenerator(assets);

      const charScene = assets.characterGltf.scene;
      charScene.scale.setScalar(1.02);
      charScene.rotation.y = Math.PI / 2;
      this.playerVisual.add(charScene);

      this.mixer = new THREE.AnimationMixer(charScene);
      for (const clip of assets.characterGltf.animations) {
        const action = this.mixer.clipAction(clip);
        this.actions[clip.name] = action;
      }

      this.resetWorld(0);

      if (!this.isSoftwareGl) {
        this.renderer.compile(this.scene, this.camera);
      }

      this.gameState = 'TITLE_MENU';
      this.pushHud(true);

      this.lastTime = performance.now();
      this.scheduleNextFrame();
    } catch (err) {
      console.error('Failed to load GLB models:', err);
    }
  }

  private playAnim(name: string, timeScale = 1, fade = 0.12): void {
    const next = this.actions[name] || this.actions['idle'] || Object.values(this.actions)[0];
    if (!next) return;
    if (this.currentAnim === name) {
      next.timeScale = timeScale;
      return;
    }
    const prev = this.actions[this.currentAnim];
    this.currentAnim = name;
    next.reset();
    next.timeScale = timeScale;
    next.setEffectiveWeight(1);
    next.play();
    if (prev && prev !== next) {
      prev.crossFadeTo(next, fade, true);
    }
  }

  private clearWorld(): void {
    for (const p of this.platforms) this.scene.remove(p.mesh);
    for (const c of this.collectibles) this.scene.remove(c.mesh);
    for (const h of this.hazards) this.scene.remove(h.mesh);
    for (const d of this.decors) this.scene.remove(d.mesh);
    this.platforms = [];
    this.collectibles = [];
    this.hazards = [];
    this.decors = [];
    for (const pt of this.particles) {
      pt.active = false;
      pt.mesh.visible = false;
    }
  }

  private resetWorld(levelId: number): void {
    this.clearWorld();
    if (!this.worldGen) return;
    this.worldGen.reset();

    this.levelId = levelId;
    this.applySkyTheme(levelId);

    if (levelId > 0) {
      const built = this.worldGen.createCampaignLevel(this.scene, levelId);
      this.platforms.push(...built.platforms);
      this.collectibles.push(...built.collectibles);
      this.hazards.push(...built.hazards);
      this.decors.push(...built.decors);
      this.generatedUntilX = built.nextX;
      this.lastEndY = built.endY;
      this.goalX = built.goalX;
      this.totalLevelCoins = built.totalCoins;
    } else {
      const starter = this.worldGen.createStarterWorld(this.scene);
      this.platforms.push(...starter.platforms);
      this.collectibles.push(...starter.collectibles);
      this.hazards.push(...starter.hazards);
      this.decors.push(...starter.decors);
      this.generatedUntilX = starter.nextX;
      this.lastEndY = starter.endY;
      this.goalX = 0;
      this.totalLevelCoins = 0;

      while (this.generatedUntilX < 34) {
        const chunk = this.worldGen.generateNextChunk(
          this.scene,
          this.generatedUntilX,
          this.lastEndY,
          0,
          this.maxLives,
          this.maxLives,
        );
        this.platforms.push(...chunk.platforms);
        this.collectibles.push(...chunk.collectibles);
        this.hazards.push(...chunk.hazards);
        this.decors.push(...chunk.decors);
        this.generatedUntilX = chunk.nextX;
        this.lastEndY = chunk.endY;
      }
    }

    this.moveLeftHeld = false;
    this.moveRightHeld = false;
    this.facing = 1;
    this.px = 0;
    this.startX = 0;
    this.maxReachedX = 0;
    this.py = 0;
    this.vx = 0;
    this.vy = 0;
    this.grounded = true;
    this.coyoteTimer = 0.1;
    this.jumpBufferTimer = 0;
    this.jumpsRemaining = 2;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.invulnTimer = 0;
    this.starTimer = 0;
    this.squashX = 1;
    this.squashY = 1;
    this.spinAngle = 0;
    this.score = 0;
    this.distance = 0;
    this.coins = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.lives = this.maxLives;
    this.earnedStars = 0;
    this.milestoneBanner = null;
    this.milestoneBannerTimer = 0;
    this.lastFlagDistance = 0;

    this.playerRoot.visible = true;
    this.playerRoot.position.set(this.px, this.py, 0);
    this.playerRoot.scale.set(1, 1, 1);
    this.playerRoot.rotation.set(0, 0, 0);
    this.playerVisual.rotation.set(0, 0, 0);
    this.playAnim('idle', 1, 0.05);

    this.camX = Math.max(2.2, this.px + this.frustumWidth * 0.14);
    this.camY = 1.6;
    this.updateCameraTransform();
  }

  public startGame(levelId = this.levelId): void {
    sound.unlock();
    sound.startBgm();
    this.resetWorld(levelId);
    this.gameState = 'PLAYING';
    this.playAnim('idle', 1, 0.08);
    this.pushHud(true);
  }

  public returnToMenu(): void {
    sound.stopBgm();
    this.resetWorld(0);
    this.gameState = 'TITLE_MENU';
    this.pushHud(true);
  }

  public togglePause(): void {
    if (this.gameState === 'PLAYING') {
      this.moveLeftHeld = false;
      this.moveRightHeld = false;
      this.gameState = 'PAUSED';
      sound.pauseBgm();
      this.pushHud(true);
    } else if (this.gameState === 'PAUSED') {
      this.gameState = 'PLAYING';
      sound.resumeBgm();
      this.lastTime = performance.now();
      this.pushHud(true);
    }
  }

  public setMoveLeft(held: boolean): void {
    if (held) sound.unlock();
    this.moveLeftHeld = held;
    if (held && !this.moveRightHeld && this.gameState === 'PLAYING') {
      this.facing = -1;
    }
  }

  public setMoveRight(held: boolean): void {
    if (held) sound.unlock();
    this.moveRightHeld = held;
    if (held && !this.moveLeftHeld && this.gameState === 'PLAYING') {
      this.facing = 1;
    }
  }

  public pressJump(): void {
    sound.unlock();
    if (this.gameState !== 'PLAYING') return;
    this.jumpBufferTimer = 0.13;
    this.tryExecuteJump();
  }

  public releaseJump(): void {
    if (this.gameState === 'PLAYING' && this.vy > 4.6 && this.dashTimer <= 0) {
      this.vy *= 0.56;
    }
  }

  public pressDash(): void {
    sound.unlock();
    if (this.gameState !== 'PLAYING') return;
    if (this.dashCooldown > 0 || this.dashTimer > 0) return;

    this.dashTimer = 0.22;
    this.dashCooldown = 1.05;
    this.vy = Math.max(0, this.vy * 0.1);
    this.squashX = 1.28;
    this.squashY = 0.78;
    sound.playDash();
    this.emitParticles(this.px - this.facing * 0.25, this.py + 0.4, '#38BDF8', 10, 4.2, 1.15, 0);
    this.pushHud(true);
  }

  public pressSlam(): void {
    sound.unlock();
    if (this.gameState !== 'PLAYING') return;
    if (!this.grounded && this.vy > -14) {
      this.vy = -16.5;
      this.dashTimer = 0;
      this.squashX = 0.8;
      this.squashY = 1.24;
      this.emitParticles(this.px, this.py + 0.6, '#E2E8F0', 5, 2.2, 0.8, 0);
    }
  }

  private tryExecuteJump(): void {
    if (this.jumpBufferTimer <= 0) return;

    if (this.grounded || this.coyoteTimer > 0) {
      this.vy = 11.4;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.jumpsRemaining = 1;
      this.squashX = 0.78;
      this.squashY = 1.28;
      sound.playJump();
      this.emitParticles(this.px, this.py + 0.08, '#E2E8F0', 7, 2.5, 0.85, -4);
      this.playAnim('jump', 1.1, 0.08);
    } else if (this.jumpsRemaining > 0) {
      this.vy = 10.7;
      this.jumpsRemaining = 0;
      this.jumpBufferTimer = 0;
      this.spinAngle = Math.PI * 2;
      this.squashX = 0.82;
      this.squashY = 1.22;
      sound.playDoubleJump();
      this.emitParticles(this.px, this.py + 0.12, '#FDE047', 9, 3.2, 0.95, -2);
      this.playAnim('jump', 1.25, 0.06);
    }
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const aspect = Math.max(0.35, w / Math.max(1, h));

    const baseHeight = 9.2;
    let fWidth = baseHeight * aspect;
    let fHeight = baseHeight;

    if (fWidth < 10.6) {
      fWidth = 10.6;
      fHeight = fWidth / aspect;
    }

    this.frustumWidth = fWidth;
    this.frustumHeight = fHeight;

    this.camera.left = -fWidth / 2;
    this.camera.right = fWidth / 2;
    this.camera.top = fHeight / 2;
    this.camera.bottom = -fHeight / 2;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(w, h, false);
  };

  private updateCameraTransform(): void {
    let sx = 0;
    let sy = 0;
    if (this.shakeTimer > 0 && this.screenShakeEnabled) {
      sx = (Math.random() - 0.5) * this.shakeAmp;
      sy = (Math.random() - 0.5) * this.shakeAmp;
    }
    this.camera.position.set(this.camX + sx, this.camY + sy, 22);
    this.camera.lookAt(this.camX + sx, this.camY + sy, 0);

    this.keyLight.position.set(this.camX + 6, this.camY + 13, 10);
    this.keyLight.target.position.set(this.camX, this.camY - 1, 0);
    this.keyLight.target.updateMatrixWorld();
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        if (!this.disposed) this.tick();
      });
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.elapsed += dt;

    if (this.gameState === 'TITLE_MENU') {
      this.updateTitleAmbient(dt);
    } else if (this.gameState === 'PLAYING') {
      this.updateGameplay(dt);
    }

    this.updateParticles(dt);

    if (this.mixer && this.gameState !== 'PAUSED') {
      this.mixer.update(dt);
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  private updateTitleAmbient(dt: number): void {
    for (const c of this.collectibles) {
      if (c.kind === 'coin' || c.kind === 'jewel' || c.kind === 'star' || c.kind === 'heart') {
        c.mesh.rotation.y += dt * 2.2;
        c.mesh.position.y = c.baseY + Math.sin(this.elapsed * 3.0 + c.phase) * 0.08;
      }
    }
    for (const d of this.decors) {
      if (d.parallax > 0) {
        d.mesh.position.x = d.baseX + Math.sin(this.elapsed * 0.2 + d.id) * 0.35;
      }
    }
    this.updateContactShadow();
    this.updateCameraTransform();
  }

  private updateGameplay(dt: number): void {
    if (this.coyoteTimer > 0) this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.starTimer > 0) this.starTimer = Math.max(0, this.starTimer - dt);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
      }
    }

    if (this.milestoneBannerTimer > 0) {
      this.milestoneBannerTimer -= dt;
      if (this.milestoneBannerTimer <= 0) {
        this.milestoneBanner = null;
      }
    }

    // Horizontal movement controlled by D (forward) & A (backward)
    let moveDir = 0;
    if (this.moveRightHeld && !this.moveLeftHeld) moveDir = 1;
    else if (this.moveLeftHeld && !this.moveRightHeld) moveDir = -1;

    if (moveDir !== 0) {
      this.facing = moveDir as 1 | -1;
    }

    const maxMoveSpeed = 7.4;

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.vx = this.facing * 15.5;
      this.vy = Math.max(0, this.vy * 0.85);
      if (Math.random() < 0.65) {
        this.emitParticles(this.px - this.facing * 0.35, this.py + 0.38, '#38BDF8', 1, 1.4, 0.75, 0);
      }
    } else {
      const targetVx = moveDir * maxMoveSpeed;
      const accel = moveDir !== 0 ? (this.grounded ? 18 : 11) : (this.grounded ? 16 : 6);
      this.vx = THREE.MathUtils.damp(this.vx, targetVx, accel, dt);
      if (moveDir === 0 && Math.abs(this.vx) < 0.08) this.vx = 0;

      this.vy += -28.0 * dt;
      this.vy = Math.max(-22, this.vy);
    }

    // Moving platforms update
    for (const p of this.platforms) {
      p.prevX = p.x;
      p.prevY = p.y;
      if (p.kind === 'moving' && p.moveAmp && p.moveSpeed) {
        const offset = Math.sin(this.elapsed * p.moveSpeed + (p.movePhase || 0)) * p.moveAmp;
        if (p.moveAxis === 'y') {
          p.y = p.baseY + offset;
          p.mesh.position.y = p.y - p.height;
        } else {
          p.x = p.baseX + offset;
          p.mesh.position.x = p.x;
        }
      }
    }

    const prevPy = this.py;
    this.px += this.vx * dt;
    this.py += this.vy * dt;

    // Keep within left boundary
    if (this.px < -2.6) {
      this.px = -2.6;
      if (this.vx < 0) this.vx = 0;
    }
    if (this.levelId > 0 && this.px > this.goalX + 3.0) {
      this.px = this.goalX + 3.0;
    }

    // Track max distance reached (for score & progress)
    if (this.px > this.maxReachedX) {
      const prevMeters = Math.floor((this.maxReachedX - this.startX) * 1.4);
      this.maxReachedX = this.px;
      const newMeters = Math.max(0, Math.floor((this.maxReachedX - this.startX) * 1.4));
      if (newMeters > prevMeters) {
        this.score += (newMeters - prevMeters);
      }
    }
    this.distance = Math.max(0, Math.floor((this.px - this.startX) * 1.4));

    // One-way platform landing
    let landedPlatform: PlatformEntity | null = null;
    const playerHalfW = 0.24;

    if (this.vy <= 0.1) {
      for (const p of this.platforms) {
        const left = p.x - p.width * 0.5 - playerHalfW;
        const right = p.x + p.width * 0.5 + playerHalfW;
        if (this.px >= left && this.px <= right) {
          if (prevPy >= p.prevY - 0.14 && this.py <= p.y + 0.06) {
            if (!landedPlatform || p.y > landedPlatform.y) {
              landedPlatform = p;
            }
          }
        }
      }
    }

    if (landedPlatform) {
      const wasAirborne = !this.grounded && this.vy < -2.5;
      this.py = landedPlatform.y;
      this.px += landedPlatform.x - landedPlatform.prevX;
      this.vy = 0;
      this.grounded = true;
      this.coyoteTimer = 0.11;
      this.jumpsRemaining = 2;
      this.spinAngle = 0;

      if (wasAirborne) {
        this.squashX = 1.24;
        this.squashY = 0.78;
        sound.playLand();
        this.emitParticles(this.px, this.py + 0.05, '#D1FAE5', 5, 2.0, 0.7, -5);
      }

      if (Math.abs(this.vx) > 1.2) {
        this.runDustTimer -= dt;
        if (this.runDustTimer <= 0) {
          this.runDustTimer = 0.22;
          sound.playStep();
          this.emitParticles(this.px - this.facing * 0.22, this.py + 0.06, '#E2E8F0', 1, 0.9, 0.55, -2);
        }
      }
    } else {
      if (this.grounded) {
        this.grounded = false;
        this.coyoteTimer = 0.11;
      }
    }

    if (this.jumpBufferTimer > 0) {
      this.tryExecuteJump();
    }

    // Update hazards
    for (const h of this.hazards) {
      if (h.patrolAmp && h.patrolSpeed) {
        h.x = h.baseX + Math.sin(this.elapsed * h.patrolSpeed + h.phase) * h.patrolAmp;
        h.mesh.position.x = h.x;
      }
      if (h.kind === 'saw') {
        h.mesh.rotation.z -= dt * 8.5;
      } else if (h.kind === 'trap-spikes' && h.spikesChild) {
        const cycle = (this.elapsed + h.phase) % 2.2;
        const active = cycle < 1.3;
        const targetOffset = active ? 0 : -0.22;
        h.spikesChild.position.y = THREE.MathUtils.damp(
          h.spikesChild.position.y,
          targetOffset,
          16,
          dt,
        );
      } else if (h.kind === 'spring' && h.triggeredAt !== undefined) {
        const age = this.elapsed - h.triggeredAt;
        const bounce = age < 0.35 ? 1 + Math.sin((age / 0.35) * Math.PI) * 0.45 : 1;
        h.mesh.scale.set(1.1, 1.1 * bounce, 1.1);
      }

      const pCenterX = this.px;
      const pCenterY = this.py + 0.42;
      const dx = Math.abs(pCenterX - h.x);

      if (h.kind === 'spring') {
        const dy = this.py - h.y;
        if (dx < h.width * 0.65 && dy >= -0.15 && dy < 0.42 && this.vy <= 2.5) {
          this.vy = 15.2;
          this.grounded = false;
          this.jumpsRemaining = 2;
          this.coyoteTimer = 0;
          this.squashX = 0.74;
          this.squashY = 1.34;
          h.triggeredAt = this.elapsed;
          sound.playSpring();
          this.emitParticles(h.x, h.y + 0.3, '#FDE047', 10, 3.8, 0.95, -5);
          this.playAnim('jump', 1.25, 0.06);
        }
        continue;
      }

      if (h.kind === 'trap-spikes') {
        const cycle = (this.elapsed + h.phase) % 2.2;
        if (cycle >= 1.25) continue;
      }

      const hCenterY = h.kind === 'saw' ? h.y : h.y + h.height * 0.5;
      const dy = Math.abs(pCenterY - hCenterY);

      if (dx < h.width * 0.44 + 0.2 && dy < h.height * 0.44 + 0.32) {
        if (this.dashTimer > 0 || this.starTimer > 0) {
          if (this.starTimer > 0 && h.kind === 'saw') {
            this.emitParticles(h.x, hCenterY, '#FDE047', 6, 3.5, 0.9, -4);
          }
        } else if (this.invulnTimer <= 0) {
          this.takeDamage();
        }
      }
    }

    // Update collectibles, crates & flags
    const pCenterY = this.py + 0.45;
    for (const c of this.collectibles) {
      if (c.collected) continue;

      if (c.kind === 'coin' || c.kind === 'jewel' || c.kind === 'star' || c.kind === 'heart') {
        c.mesh.rotation.y += dt * 2.8;
        c.mesh.position.y = c.baseY + Math.sin(this.elapsed * 3.4 + c.phase) * 0.08;

        if (this.starTimer > 0 && (c.kind === 'coin' || c.kind === 'jewel')) {
          const mdx = this.px - c.x;
          const mdy = pCenterY - c.y;
          const distSq = mdx * mdx + mdy * mdy;
          if (distSq < 14 && distSq > 0.01) {
            const dist = Math.sqrt(distSq);
            const pull = 12 * dt;
            c.x += (mdx / dist) * pull;
            c.y += (mdy / dist) * pull;
            c.baseY = c.y;
            c.mesh.position.x = c.x;
            c.mesh.position.y = c.y;
          }
        }
      }

      const targetY = c.kind === 'crate' || c.kind === 'flag' || c.kind === 'goal' ? c.y + 0.42 : c.y;
      const dx = this.px - c.x;
      const dy = pCenterY - targetY;
      const hitDist = c.radius + 0.34;

      if (dx * dx + dy * dy <= hitDist * hitDist) {
        if (c.kind === 'crate') {
          c.collected = true;
          c.mesh.visible = false;
          if (this.dashTimer > 0 || this.vy < -6 || this.starTimer > 0) {
            this.score += 40 * this.combo;
            this.bumpCombo();
            this.triggerShake(0.14, 0.14);
            this.emitParticles(c.x, c.y + 0.35, '#D97706', 12, 4.8, 1.1, -12);
          } else {
            this.score += 20;
            this.vy = Math.max(this.vy, 6.2);
            this.emitParticles(c.x, c.y + 0.35, '#D97706', 8, 3.2, 0.9, -10);
          }
          sound.playSmash();
          continue;
        }

        c.collected = true;
        if (c.kind !== 'flag' && c.kind !== 'goal') {
          c.mesh.visible = false;
        }

        if (c.kind === 'coin') {
          this.coins += 1;
          this.score += 10 * this.combo;
          this.bumpCombo();
          sound.playCoin(this.combo);
          this.emitParticles(c.x, c.y, '#FACC15', 6, 2.8, 0.85, -6);
        } else if (c.kind === 'jewel') {
          this.score += 50 * this.combo;
          this.bumpCombo();
          sound.playJewel();
          this.emitParticles(c.x, c.y, '#38BDF8', 10, 3.6, 1.0, -5);
        } else if (c.kind === 'star') {
          this.score += 100;
          this.starTimer = 5.5;
          this.bumpCombo();
          sound.playStar();
          this.emitParticles(c.x, c.y, '#FDE047', 14, 4.4, 1.15, -3);
        } else if (c.kind === 'heart') {
          if (this.lives < this.maxLives) {
            this.lives += 1;
          } else {
            this.score += 75;
          }
          sound.playHeart();
          this.emitParticles(c.x, c.y, '#FB7185', 10, 3.4, 1.0, -4);
        } else if (c.kind === 'flag') {
          if (this.distance - this.lastFlagDistance >= 100) {
            this.lastFlagDistance = this.distance;
            this.score += 150;
            this.milestoneBanner = `${this.distance} m · +150`;
            this.milestoneBannerTimer = 2.4;
            sound.playMilestone();
            this.emitParticles(c.x, c.y + 0.8, '#34D399', 14, 4.5, 1.1, -6);
            this.emitParticles(c.x, c.y + 0.8, '#FACC15', 10, 4.5, 1.1, -6);
          }
        } else if (c.kind === 'goal') {
          this.triggerLevelComplete(c.x, c.y);
          return;
        }
      }
    }

    if (this.py < -5.8) {
      this.handlePitFall();
    }

    for (const d of this.decors) {
      if (d.parallax > 0) {
        d.mesh.position.x = d.baseX + (this.camX - d.baseX) * d.parallax * 0.25;
      }
    }

    // Endless mode streaming (with generous 42-unit rear buffer for backward walking with A)
    if (this.levelId === 0 && this.worldGen) {
      while (this.generatedUntilX < this.px + 28) {
        const chunk = this.worldGen.generateNextChunk(
          this.scene,
          this.generatedUntilX,
          this.lastEndY,
          this.distance,
          this.lives,
          this.maxLives,
        );
        this.platforms.push(...chunk.platforms);
        this.collectibles.push(...chunk.collectibles);
        this.hazards.push(...chunk.hazards);
        this.decors.push(...chunk.decors);
        this.generatedUntilX = chunk.nextX;
        this.lastEndY = chunk.endY;
      }
      this.pruneBehind(this.px - 42);
    }

    // Character squash-stretch, facing turn & animation state
    this.squashX = THREE.MathUtils.damp(this.squashX, 1, 14, dt);
    this.squashY = THREE.MathUtils.damp(this.squashY, 1, 14, dt);
    if (this.spinAngle > 0) {
      this.spinAngle = Math.max(0, this.spinAngle - dt * 16);
    }

    this.playerRoot.position.set(this.px, this.py, 0);
    this.playerRoot.scale.set(this.squashX, this.squashY, 1);

    const targetYaw = this.facing === 1 ? 0 : Math.PI;
    this.playerVisual.rotation.y = THREE.MathUtils.damp(
      this.playerVisual.rotation.y,
      targetYaw,
      18,
      dt,
    );

    const dashTilt = this.dashTimer > 0 ? -this.facing * 0.3 : 0;
    this.playerRoot.rotation.z = THREE.MathUtils.damp(
      this.playerRoot.rotation.z,
      dashTilt - this.facing * this.spinAngle,
      18,
      dt,
    );

    if (this.invulnTimer > 0) {
      this.playerRoot.visible = Math.floor(this.invulnTimer * 14) % 2 === 0;
    } else {
      this.playerRoot.visible = true;
    }

    if (this.dashTimer > 0) {
      this.playAnim('sprint', 2.0, 0.05);
    } else if (!this.grounded) {
      if (this.vy < -10) {
        this.playAnim('crouch', 1.0, 0.08);
      } else if (this.vy > 0.5) {
        this.playAnim('jump', 1.0, 0.08);
      } else {
        this.playAnim('fall', 1.0, 0.1);
      }
    } else if (Math.abs(this.vx) > 0.6) {
      this.playAnim('sprint', Math.max(0.75, Math.abs(this.vx) / 5.5), 0.08);
    } else {
      this.playAnim('idle', 1.0, 0.1);
    }

    // Bidirectional smooth camera tracking
    const targetCamX = Math.max(2.0, this.px + this.facing * (this.frustumWidth * 0.14));
    const targetCamY = THREE.MathUtils.clamp(this.py + 1.45, 0.6, 5.0);
    this.camX = THREE.MathUtils.damp(this.camX, targetCamX, 6.5, dt);
    this.camY = THREE.MathUtils.damp(this.camY, targetCamY, 6.5, dt);

    this.updateContactShadow();
    this.updateCameraTransform();

    if (this.levelId === 0 && this.score > this.bestScore) {
      this.bestScore = this.score;
    }

    if (this.elapsed - this.lastHudPush >= 0.05) {
      this.pushHud(false);
    }
  }

  private triggerLevelComplete(flagX: number, flagY: number): void {
    this.moveLeftHeld = false;
    this.moveRightHeld = false;
    this.gameState = 'LEVEL_COMPLETE';
    this.playerRoot.visible = true;
    this.playAnim('emote-yes', 1.0, 0.08);
    sound.stopBgm();
    sound.playMilestone();

    this.score += 300 + this.lives * 100;
    const coinRatio = this.totalLevelCoins > 0 ? this.coins / this.totalLevelCoins : 1;
    let stars = 1;
    if (this.lives >= 2 && coinRatio >= 0.5) stars = 2;
    if (this.lives === this.maxLives && coinRatio >= 0.75) stars = 3;
    this.earnedStars = stars;

    this.emitParticles(flagX, flagY + 0.9, '#34D399', 16, 4.8, 1.15, -6);
    this.emitParticles(flagX, flagY + 0.9, '#FACC15', 16, 5.0, 1.15, -6);

    this.onLevelCompleteCallback?.(this.levelId, stars, this.score);
    this.pushHud(true);
  }

  private bumpCombo(): void {
    this.combo = Math.min(8, this.combo + 1);
    this.comboTimer = 2.6;
  }

  private triggerShake(amp: number, duration: number): void {
    if (!this.screenShakeEnabled) return;
    this.shakeAmp = amp;
    this.shakeTimer = duration;
  }

  private takeDamage(): void {
    this.lives -= 1;
    this.combo = 1;
    this.comboTimer = 0;
    this.invulnTimer = 1.45;
    this.triggerShake(0.24, 0.22);
    this.emitParticles(this.px, this.py + 0.45, '#EF4444', 12, 4.0, 1.0, -8);

    if (this.lives <= 0) {
      this.triggerGameOver();
    } else {
      this.vy = 7.2;
      sound.playHurt();
      this.pushHud(true);
    }
  }

  private handlePitFall(): void {
    this.lives -= 1;
    this.combo = 1;
    this.comboTimer = 0;
    this.triggerShake(0.26, 0.24);

    if (this.lives <= 0) {
      this.triggerGameOver();
      return;
    }

    sound.playHurt();
    let rescue: PlatformEntity | null = null;
    let bestDist = Infinity;
    for (const p of this.platforms) {
      if (p.kind !== 'moving') {
        const d = Math.abs(p.x - this.px);
        if (d < bestDist) {
          bestDist = d;
          rescue = p;
        }
      }
    }
    if (rescue) {
      this.px = rescue.x;
      this.py = rescue.y + 0.6;
    } else {
      this.py = 3.0;
    }
    this.vx = 0;
    this.vy = 2.0;
    this.dashTimer = 0;
    this.invulnTimer = 1.6;
    this.jumpsRemaining = 2;
    this.emitParticles(this.px, this.py + 0.4, '#38BDF8', 12, 3.6, 1.0, -4);
    this.pushHud(true);
  }

  private triggerGameOver(): void {
    this.moveLeftHeld = false;
    this.moveRightHeld = false;
    this.gameState = 'GAME_OVER';
    this.playerRoot.visible = true;
    this.playAnim('die', 1.0, 0.1);
    sound.stopBgm();
    sound.playGameOver();

    if (this.levelId === 0 && this.score >= this.bestScore) {
      this.bestScore = this.score;
      try {
        localStorage.setItem(BEST_SCORE_KEY, String(this.bestScore));
      } catch {
        // ignore
      }
    }
    this.pushHud(true);
  }

  private updateContactShadow(): void {
    let groundY: number | null = null;
    for (const p of this.platforms) {
      const halfW = p.width * 0.5 + 0.15;
      if (this.px >= p.x - halfW && this.px <= p.x + halfW && p.y <= this.py + 0.15) {
        if (groundY === null || p.y > groundY) {
          groundY = p.y;
        }
      }
    }
    if (groundY !== null) {
      const heightAbove = Math.max(0, this.py - groundY);
      const scale = Math.max(0.25, 1 - heightAbove * 0.16);
      this.contactShadow.visible = heightAbove < 4.5;
      this.contactShadow.position.set(this.px, groundY + 0.02, 0);
      this.contactShadow.scale.setScalar(scale);
      (this.contactShadow.material as THREE.MeshBasicMaterial).opacity = 0.45 * scale;
    } else {
      this.contactShadow.visible = false;
    }
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const t = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(p.baseScale * t);
    }
  }

  private pruneBehind(cutoffX: number): void {
    this.platforms = this.platforms.filter((p) => {
      if (p.x + p.width < cutoffX) {
        this.scene.remove(p.mesh);
        return false;
      }
      return true;
    });
    this.collectibles = this.collectibles.filter((c) => {
      if (c.x + 1 < cutoffX) {
        this.scene.remove(c.mesh);
        return false;
      }
      return true;
    });
    this.hazards = this.hazards.filter((h) => {
      if (h.x + 1.5 < cutoffX) {
        this.scene.remove(h.mesh);
        return false;
      }
      return true;
    });
    this.decors = this.decors.filter((d) => {
      if (d.mesh.position.x + 6 < cutoffX) {
        this.scene.remove(d.mesh);
        return false;
      }
      return true;
    });
  }

  private pushHud(force: boolean): void {
    if (!force && this.elapsed - this.lastHudPush < 0.05) return;
    this.lastHudPush = this.elapsed;

    const levelProgressRatio =
      this.levelId > 0 && this.goalX > 0
        ? Math.max(0, Math.min(1, this.px / this.goalX))
        : 0;

    this.onHudUpdate({
      gameState: this.gameState,
      loadProgress: this.loadProgress,
      levelId: this.levelId,
      levelProgressRatio,
      score: this.score,
      bestScore: this.bestScore,
      distance: this.distance,
      coins: this.coins,
      totalLevelCoins: this.totalLevelCoins,
      combo: this.combo,
      comboProgress: Math.max(0, Math.min(1, this.comboTimer / 2.6)),
      lives: Math.max(0, this.lives),
      maxLives: this.maxLives,
      dashCooldownRatio: Math.max(0, Math.min(1, this.dashCooldown / 1.05)),
      starTimeLeft: Math.max(0, this.starTimer),
      jumpsRemaining: this.jumpsRemaining,
      earnedStars: this.earnedStars,
      milestoneBanner: this.milestoneBanner,
    });
  }

  public dispose(): void {
    this.disposed = true;
    sound.stopBgm();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);

    this.clearWorld();
    this.particleGeo.dispose();
    for (const p of this.particles) {
      (p.mesh.material as THREE.Material).dispose();
    }
    this.contactShadow.geometry.dispose();
    (this.contactShadow.material as THREE.Material).dispose();
    this.skyTexture.dispose();
    this.envTexture.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
