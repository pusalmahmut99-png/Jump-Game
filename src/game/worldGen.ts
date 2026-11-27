import type * as THREE from 'three';
import type { LoadedAssets, ModelKey } from './assets';
import type {
  CollectibleEntity,
  CollectibleKind,
  DecorEntity,
  HazardEntity,
  HazardKind,
  PlatformEntity,
  PlatformKind,
} from './types';

export interface WorldChunkResult {
  nextX: number;
  endY: number;
  platforms: PlatformEntity[];
  collectibles: CollectibleEntity[];
  hazards: HazardEntity[];
  decors: DecorEntity[];
}

export class WorldGenerator {
  private nextId = 1;
  private lastMilestoneTier = 0;

  constructor(private assets: LoadedAssets) {}

  public reset(): void {
    this.nextId = 1;
    this.lastMilestoneTier = 0;
  }

  private id(): number {
    return this.nextId++;
  }

  private addPlatform(
    list: PlatformEntity[],
    scene: THREE.Scene,
    kind: PlatformKind,
    centerX: number,
    topY: number,
    opts?: {
      moveAxis?: 'x' | 'y';
      moveAmp?: number;
      moveSpeed?: number;
      movePhase?: number;
      z?: number;
    },
  ): PlatformEntity {
    const modelMap: Record<PlatformKind, Exclude<ModelKey, 'character'>> = {
      grass: 'blockGrass',
      'grass-long': 'blockGrassLong',
      'grass-large': 'blockGrassLarge',
      moving: 'blockMovingBlue',
    };
    const sizeMap: Record<PlatformKind, { w: number; h: number }> = {
      grass: { w: 1.08, h: 1.0 },
      'grass-long': { w: 2.08, h: 1.0 },
      'grass-large': { w: 2.08, h: 1.0 },
      moving: { w: 1.25, h: 0.5 },
    };

    const mesh = this.assets.cloneProp(modelMap[kind]);
    const { w, h } = sizeMap[kind];
    if (kind === 'moving') {
      mesh.scale.set(1.25, 1.0, 1.0);
    }
    const z = opts?.z ?? 0;
    mesh.position.set(centerX, topY - h, z);
    scene.add(mesh);

    const entity: PlatformEntity = {
      id: this.id(),
      kind,
      mesh,
      x: centerX,
      y: topY,
      baseX: centerX,
      baseY: topY,
      width: w,
      height: h,
      moveAxis: opts?.moveAxis,
      moveAmp: opts?.moveAmp,
      moveSpeed: opts?.moveSpeed,
      movePhase: opts?.movePhase ?? 0,
      prevX: centerX,
      prevY: topY,
    };
    list.push(entity);
    return entity;
  }

  private addCollectible(
    list: CollectibleEntity[],
    scene: THREE.Scene,
    kind: CollectibleKind,
    x: number,
    y: number,
    phase = 0,
  ): CollectibleEntity {
    const modelMap: Record<CollectibleKind, Exclude<ModelKey, 'character'>> = {
      coin: 'coinGold',
      jewel: 'jewel',
      star: 'star',
      heart: 'heart',
      crate: 'crate',
      flag: 'flag',
      goal: 'flag',
    };
    const scaleMap: Record<CollectibleKind, number> = {
      coin: 1.15,
      jewel: 1.35,
      star: 1.45,
      heart: 1.25,
      crate: 1.45,
      flag: 1.35,
      goal: 1.8,
    };
    const radiusMap: Record<CollectibleKind, number> = {
      coin: 0.44,
      jewel: 0.48,
      star: 0.52,
      heart: 0.48,
      crate: 0.55,
      flag: 0.65,
      goal: 0.85,
    };

    const mesh = this.assets.cloneProp(modelMap[kind]);
    const s = scaleMap[kind];
    mesh.scale.setScalar(s);
    mesh.position.set(x, y, 0);
    if (kind === 'flag' || kind === 'goal') {
      mesh.rotation.y = -Math.PI * 0.15;
    }
    scene.add(mesh);

    const entity: CollectibleEntity = {
      id: this.id(),
      kind,
      mesh,
      x,
      y,
      baseY: y,
      radius: radiusMap[kind],
      collected: false,
      phase,
    };
    list.push(entity);
    return entity;
  }

  private addHazard(
    list: HazardEntity[],
    scene: THREE.Scene,
    kind: HazardKind,
    x: number,
    y: number,
    opts?: { patrolAmp?: number; patrolSpeed?: number; phase?: number; scale?: number },
  ): HazardEntity {
    const modelMap: Record<HazardKind, Exclude<ModelKey, 'character'>> = {
      saw: 'saw',
      'spike-block': 'spikeBlock',
      'trap-spikes': 'trapSpikes',
      spring: 'spring',
    };

    const mesh = this.assets.cloneProp(modelMap[kind]);
    const scale = opts?.scale ?? (kind === 'saw' ? 1.12 : kind === 'spring' ? 1.1 : kind === 'trap-spikes' ? 1.2 : 0.85);
    mesh.scale.setScalar(scale);
    mesh.position.set(x, y, 0);
    scene.add(mesh);

    let width = 0.65;
    let height = 0.65;
    if (kind === 'saw') {
      width = 0.72 * scale;
      height = 0.72 * scale;
    } else if (kind === 'spring') {
      width = 0.78 * scale;
      height = 0.36 * scale;
    } else if (kind === 'trap-spikes') {
      width = 0.58 * scale;
      height = 0.24 * scale;
    } else if (kind === 'spike-block') {
      width = 0.76 * scale;
      height = 0.76 * scale;
    }

    const spikesChild = kind === 'trap-spikes' ? mesh.getObjectByName('spikes') : undefined;

    const entity: HazardEntity = {
      id: this.id(),
      kind,
      mesh,
      x,
      y,
      baseX: x,
      baseY: y,
      width,
      height,
      patrolAmp: opts?.patrolAmp,
      patrolSpeed: opts?.patrolSpeed,
      phase: opts?.phase ?? 0,
      spikesChild,
    };
    list.push(entity);
    return entity;
  }

  private addDecor(
    list: DecorEntity[],
    scene: THREE.Scene,
    key: 'tree' | 'treePine' | 'flowers' | 'grass' | 'cloud',
    x: number,
    y: number,
    z: number,
    scale = 1,
    parallax = 0,
  ): DecorEntity {
    const mesh = this.assets.cloneProp(key);
    mesh.scale.setScalar(scale);
    mesh.position.set(x, y, z);
    if (key === 'tree' || key === 'treePine') {
      mesh.rotation.y = (Math.random() - 0.5) * 0.8;
    }
    scene.add(mesh);

    const entity: DecorEntity = {
      id: this.id(),
      mesh,
      x,
      baseX: x,
      parallax,
    };
    list.push(entity);
    return entity;
  }

  private addCoinArc(
    collectibles: CollectibleEntity[],
    scene: THREE.Scene,
    startX: number,
    endX: number,
    baseY: number,
    peakHeight: number,
    count: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const x = startX + (endX - startX) * t;
      const arc = 4 * t * (1 - t);
      const y = baseY + arc * peakHeight;
      this.addCollectible(collectibles, scene, 'coin', x, y, i * 0.45);
    }
  }

  public createStarterWorld(scene: THREE.Scene): WorldChunkResult {
    const platforms: PlatformEntity[] = [];
    const collectibles: CollectibleEntity[] = [];
    const hazards: HazardEntity[] = [];
    const decors: DecorEntity[] = [];

    // Wide safe starting runway from x = -4 to x = 10
    const startY = 0;
    for (let cx = -3; cx <= 9; cx += 2) {
      this.addPlatform(platforms, scene, 'grass-large', cx, startY);
      if (cx >= -1 && cx <= 7 && cx % 4 === 1) {
        this.addDecor(decors, scene, cx === 1 ? 'tree' : 'treePine', cx - 0.3, startY, -0.75, 1.15);
      }
      if (cx % 2 === 1) {
        this.addDecor(decors, scene, cx % 4 === 3 ? 'flowers' : 'grass', cx + 0.4, startY, -0.55, 0.9);
      }
    }

    // Inviting starter coins and a dashable crate
    this.addCoinArc(collectibles, scene, 3.2, 6.4, 0.5, 1.35, 5);
    this.addCollectible(collectibles, scene, 'crate', 8.4, startY);

    // Distant background clouds
    for (let cx = -6; cx <= 24; cx += 6.5) {
      this.addDecor(
        decors,
        scene,
        'cloud',
        cx + Math.random() * 2,
        4.2 + Math.random() * 2.5,
        -5.5 - Math.random() * 3,
        1.5 + Math.random() * 0.9,
        0.35,
      );
    }

    return {
      nextX: 10.0,
      endY: startY,
      platforms,
      collectibles,
      hazards,
      decors,
    };
  }

  public generateNextChunk(
    scene: THREE.Scene,
    startX: number,
    prevY: number,
    distanceMeters: number,
    playerLives: number,
    maxLives: number,
  ): WorldChunkResult {
    const platforms: PlatformEntity[] = [];
    const collectibles: CollectibleEntity[] = [];
    const hazards: HazardEntity[] = [];
    const decors: DecorEntity[] = [];

    const difficulty = Math.min(1, distanceMeters / 900);

    // Occasional distant background cloud
    if (Math.random() < 0.78) {
      this.addDecor(
        decors,
        scene,
        'cloud',
        startX + 4 + Math.random() * 5,
        4.0 + Math.random() * 3.0,
        -5.0 - Math.random() * 3.5,
        1.5 + Math.random() * 0.9,
        0.35,
      );
    }

    // Milestone sanctuary every 250m
    const milestoneTier = Math.floor(distanceMeters / 250);
    if (milestoneTier > this.lastMilestoneTier && distanceMeters >= 240) {
      this.lastMilestoneTier = milestoneTier;
      return this.buildSanctuaryChunk(
        scene,
        startX,
        prevY,
        playerLives < maxLives,
        platforms,
        collectibles,
        hazards,
        decors,
      );
    }

    const patterns = [
      'steppedIslands',
      'springSkyway',
      'sawCorridor',
      'movingBridge',
      'crateBlitz',
      'spikeVault',
      'meadowSplit',
    ] as const;

    const choice = patterns[Math.floor(Math.random() * patterns.length)];

    switch (choice) {
      case 'steppedIslands': {
        let curX = startX + 1.55 + difficulty * 0.45;
        let curY = prevY;
        const steps = 3 + (Math.random() > 0.5 ? 1 : 0);

        for (let i = 0; i < steps; i++) {
          const dy = i % 2 === 0 ? 0.85 : -0.55;
          curY = Math.max(-1.6, Math.min(2.6, curY + dy));
          const kind: PlatformKind = i === 1 ? 'grass-long' : 'grass';
          const w = kind === 'grass-long' ? 2.0 : 1.0;

          this.addPlatform(platforms, scene, kind, curX + w * 0.5, curY);
          this.addCoinArc(collectibles, scene, curX - 0.8, curX + w * 0.5, curY + 0.55, 0.9, 3);
          if (i === steps - 1 && Math.random() < 0.45) {
            this.addCollectible(collectibles, scene, 'jewel', curX + w * 0.5, curY + 0.75);
          }

          curX += w + 1.5 + difficulty * 0.55;
        }
        return { nextX: curX - 0.4, endY: curY, platforms, collectibles, hazards, decors };
      }

      case 'springSkyway': {
        const baseGap = 1.65;
        let curX = startX + baseGap;
        const lowY = Math.max(-1.4, prevY - 0.4);

        // Lower launch platform with spring
        this.addPlatform(platforms, scene, 'grass-large', curX + 1.0, lowY);
        this.addPlatform(platforms, scene, 'grass-large', curX + 3.0, lowY);
        this.addDecor(decors, scene, 'flowers', curX + 0.5, lowY, -0.55, 0.9);
        this.addHazard(hazards, scene, 'spring', curX + 2.2, lowY);

        // High skyway reachable via spring or double jump
        const highY = lowY + 2.6;
        this.addPlatform(platforms, scene, 'grass-long', curX + 5.6, highY);
        this.addPlatform(platforms, scene, 'grass-long', curX + 7.7, highY);
        this.addCoinArc(collectibles, scene, curX + 2.6, curX + 5.2, lowY + 1.4, 2.0, 5);
        this.addCollectible(collectibles, scene, Math.random() < 0.35 ? 'star' : 'jewel', curX + 6.7, highY + 0.55);

        // Optional lower safety platform so player isn't unfairly trapped
        this.addPlatform(platforms, scene, 'grass-long', curX + 6.3, lowY);
        this.addHazard(hazards, scene, 'saw', curX + 6.3, lowY + 0.42, { phase: 0.4 });

        return { nextX: curX + 8.9, endY: highY * 0.6 + lowY * 0.4, platforms, collectibles, hazards, decors };
      }

      case 'sawCorridor': {
        const gap = 1.7 + difficulty * 0.35;
        const curX = startX + gap;
        const y = Math.max(-1.2, Math.min(1.6, prevY + (Math.random() - 0.5) * 0.8));

        for (let i = 0; i < 4; i++) {
          this.addPlatform(platforms, scene, 'grass-large', curX + 1.0 + i * 2.0, y);
        }
        this.addDecor(decors, scene, 'treePine', curX + 1.0, y, -0.75, 1.15);
        this.addDecor(decors, scene, 'tree', curX + 6.8, y, -0.75, 1.1);

        // Patrolling spinning saw
        this.addHazard(hazards, scene, 'saw', curX + 3.2, y + 0.42, {
          patrolAmp: 1.15,
          patrolSpeed: 2.1 + difficulty * 1.1,
        });
        if (difficulty > 0.3) {
          this.addHazard(hazards, scene, 'saw', curX + 6.2, y + 0.42, {
            patrolAmp: 0.9,
            patrolSpeed: 2.4,
            phase: Math.PI,
          });
        }

        // High coin arc above saw
        this.addCoinArc(collectibles, scene, curX + 1.8, curX + 4.6, y + 1.35, 1.0, 4);
        this.addCollectible(collectibles, scene, 'coin', curX + 6.4, y + 1.6);

        return { nextX: curX + 8.2, endY: y, platforms, collectibles, hazards, decors };
      }

      case 'movingBridge': {
        const gap = 1.6;
        let curX = startX + gap;
        const y = Math.max(-1.0, Math.min(1.5, prevY));

        this.addPlatform(platforms, scene, 'moving', curX + 0.8, y, {
          moveAxis: 'y',
          moveAmp: 0.75,
          moveSpeed: 2.0 + difficulty * 0.6,
          movePhase: 0,
        });
        this.addCollectible(collectibles, scene, 'coin', curX + 0.8, y + 1.15);

        curX += 2.9;
        this.addPlatform(platforms, scene, 'moving', curX + 0.8, y + 0.2, {
          moveAxis: 'y',
          moveAmp: 0.85,
          moveSpeed: 2.2 + difficulty * 0.6,
          movePhase: Math.PI * 0.8,
        });
        this.addCollectible(collectibles, scene, 'jewel', curX + 0.8, y + 1.35);

        curX += 2.9;
        this.addPlatform(platforms, scene, 'grass-long', curX + 1.0, y);
        this.addDecor(decors, scene, 'grass', curX + 1.2, y, -0.55, 0.95);

        return { nextX: curX + 2.2, endY: y, platforms, collectibles, hazards, decors };
      }

      case 'crateBlitz': {
        const curX = startX + 1.65;
        const y = Math.max(-1.2, Math.min(1.5, prevY));

        for (let i = 0; i < 3; i++) {
          this.addPlatform(platforms, scene, 'grass-large', curX + 1.0 + i * 2.0, y);
        }
        this.addDecor(decors, scene, 'tree', curX + 0.7, y, -0.75, 1.1);

        // Line of smashable crates + reward coins
        this.addCollectible(collectibles, scene, 'crate', curX + 2.1, y);
        this.addCollectible(collectibles, scene, 'crate', curX + 3.1, y);
        this.addCollectible(collectibles, scene, 'crate', curX + 4.1, y);
        this.addCoinArc(collectibles, scene, curX + 2.0, curX + 4.5, y + 1.05, 0.65, 4);
        if (Math.random() < 0.35) {
          this.addCollectible(collectibles, scene, 'star', curX + 5.2, y + 0.6);
        }

        return { nextX: curX + 6.2, endY: y, platforms, collectibles, hazards, decors };
      }

      case 'spikeVault': {
        const curX = startX + 1.75;
        const y = Math.max(-1.2, Math.min(1.6, prevY + 0.3));

        for (let i = 0; i < 3; i++) {
          this.addPlatform(platforms, scene, 'grass-large', curX + 1.0 + i * 2.0, y);
        }
        this.addDecor(decors, scene, 'flowers', curX + 0.6, y, -0.55, 0.9);
        this.addDecor(decors, scene, 'treePine', curX + 5.1, y, -0.75, 1.2);

        this.addHazard(hazards, scene, 'trap-spikes', curX + 2.5, y, { phase: 0 });
        if (difficulty > 0.25) {
          this.addHazard(hazards, scene, 'spike-block', curX + 4.3, y + 1.85, {
            patrolAmp: 0,
          });
          this.addCollectible(collectibles, scene, 'coin', curX + 4.3, y + 0.5);
        } else {
          this.addCoinArc(collectibles, scene, curX + 1.8, curX + 3.4, y + 1.1, 0.9, 3);
        }

        return { nextX: curX + 6.2, endY: y, platforms, collectibles, hazards, decors };
      }

      case 'meadowSplit':
      default: {
        const curX = startX + 1.6;
        const y = Math.max(-1.0, Math.min(1.4, prevY));

        this.addPlatform(platforms, scene, 'grass-long', curX + 1.0, y);
        this.addPlatform(platforms, scene, 'grass-long', curX + 3.0, y);
        this.addDecor(decors, scene, 'tree', curX + 1.6, y, -0.75, 1.15);

        // Upper bonus shelf
        this.addPlatform(platforms, scene, 'grass-long', curX + 5.5, y + 1.75);
        this.addCollectible(collectibles, scene, 'jewel', curX + 5.5, y + 2.35);

        // Lower path
        this.addPlatform(platforms, scene, 'grass-long', curX + 5.5, y - 0.5);
        this.addCoinArc(collectibles, scene, curX + 4.5, curX + 6.5, y - 0.05, 0.4, 3);

        this.addPlatform(platforms, scene, 'grass-long', curX + 8.3, y + 0.4);
        return { nextX: curX + 9.5, endY: y + 0.4, platforms, collectibles, hazards, decors };
      }
    }
  }

  private buildSanctuaryChunk(
    scene: THREE.Scene,
    startX: number,
    prevY: number,
    needsHeart: boolean,
    platforms: PlatformEntity[],
    collectibles: CollectibleEntity[],
    hazards: HazardEntity[],
    decors: DecorEntity[],
  ): WorldChunkResult {
    const curX = startX + 1.6;
    const y = Math.max(-0.5, Math.min(1.0, prevY));

    for (let i = 0; i < 3; i++) {
      this.addPlatform(platforms, scene, 'grass-large', curX + 1.0 + i * 2.0, y);
    }

    this.addDecor(decors, scene, 'tree', curX + 0.9, y, -0.75, 1.2);
    this.addDecor(decors, scene, 'flowers', curX + 2.0, y, -0.55, 1.0);
    this.addDecor(decors, scene, 'treePine', curX + 5.1, y, -0.75, 1.25);

    this.addCollectible(collectibles, scene, 'flag', curX + 2.9, y);
    this.addCollectible(collectibles, scene, needsHeart ? 'heart' : 'star', curX + 4.1, y + 0.65);
    this.addCoinArc(collectibles, scene, curX + 1.2, curX + 5.0, y + 1.35, 0.6, 5);

    return {
      nextX: curX + 6.3,
      endY: y,
      platforms,
      collectibles,
      hazards,
      decors,
    };
  }

  public createCampaignLevel(
    scene: THREE.Scene,
    levelId: number,
  ): WorldChunkResult & { goalX: number; totalCoins: number } {
    const platforms: PlatformEntity[] = [];
    const collectibles: CollectibleEntity[] = [];
    const hazards: HazardEntity[] = [];
    const decors: DecorEntity[] = [];

    // Safe starting terrace
    for (let cx = -3; cx <= 5; cx += 2) {
      this.addPlatform(platforms, scene, 'grass-large', cx, 0);
      if (cx === -1) this.addDecor(decors, scene, 'tree', cx, 0, -0.75, 1.15);
      if (cx === 3) this.addDecor(decors, scene, 'flowers', cx, 0, -0.55, 0.95);
    }
    this.addCoinArc(collectibles, scene, 1.8, 4.4, 0.45, 1.0, 4);

    let curX = 6.0;
    let curY = 0;

    // Curated sequences per level
    const sequences: Record<number, Array<'islands' | 'spring' | 'saw' | 'bridge' | 'crates' | 'spikes' | 'split'>> = {
      1: ['islands', 'crates', 'spring', 'islands', 'saw', 'crates'],
      2: ['islands', 'saw', 'bridge', 'crates', 'spring', 'saw', 'split'],
      3: ['spikes', 'spring', 'bridge', 'saw', 'crates', 'spikes', 'islands', 'spring'],
      4: ['saw', 'bridge', 'spikes', 'crates', 'spring', 'saw', 'bridge', 'spikes', 'split'],
    };

    const seq = sequences[levelId] || sequences[1];
    const diff = (levelId - 1) * 0.28;

    for (let idx = 0; idx < seq.length; idx++) {
      const step = seq[idx];
      if (step === 'islands') {
        let x = curX + 1.5;
        for (let i = 0; i < 3; i++) {
          curY = Math.max(-1.2, Math.min(2.2, curY + (i % 2 === 0 ? 0.75 : -0.45)));
          const kind: PlatformKind = i === 1 ? 'grass-long' : 'grass';
          const w = kind === 'grass-long' ? 2.0 : 1.0;
          this.addPlatform(platforms, scene, kind, x + w * 0.5, curY);
          this.addCoinArc(collectibles, scene, x - 0.6, x + w * 0.5, curY + 0.5, 0.85, 3);
          if (i === 2) {
            this.addCollectible(collectibles, scene, 'jewel', x + w * 0.5, curY + 0.75);
          }
          x += w + 1.55 + diff * 0.25;
        }
        curX = x - 0.3;
      } else if (step === 'spring') {
        const x = curX + 1.55;
        const lowY = Math.max(-1.2, curY - 0.3);
        this.addPlatform(platforms, scene, 'grass-large', x + 1.0, lowY);
        this.addPlatform(platforms, scene, 'grass-large', x + 3.0, lowY);
        this.addHazard(hazards, scene, 'spring', x + 2.1, lowY);

        const highY = lowY + 2.4;
        this.addPlatform(platforms, scene, 'grass-long', x + 5.4, highY);
        this.addPlatform(platforms, scene, 'grass-long', x + 7.4, highY);
        this.addCoinArc(collectibles, scene, x + 2.5, x + 5.0, lowY + 1.3, 1.8, 5);
        this.addCollectible(collectibles, scene, idx % 2 === 0 ? 'star' : 'jewel', x + 6.4, highY + 0.55);

        this.addPlatform(platforms, scene, 'grass-long', x + 6.0, lowY);
        curX = x + 8.6;
        curY = highY * 0.6 + lowY * 0.4;
      } else if (step === 'saw') {
        const x = curX + 1.6;
        const y = Math.max(-1.0, Math.min(1.4, curY));
        for (let i = 0; i < 4; i++) {
          this.addPlatform(platforms, scene, 'grass-large', x + 1.0 + i * 2.0, y);
        }
        this.addDecor(decors, scene, 'treePine', x + 0.9, y, -0.75, 1.15);
        this.addHazard(hazards, scene, 'saw', x + 3.2, y + 0.42, {
          patrolAmp: levelId >= 2 ? 1.1 : 0.4,
          patrolSpeed: 2.0 + diff,
        });
        if (levelId >= 3) {
          this.addHazard(hazards, scene, 'saw', x + 6.0, y + 0.42, {
            patrolAmp: 0.85,
            patrolSpeed: 2.3 + diff,
            phase: Math.PI,
          });
        }
        this.addCoinArc(collectibles, scene, x + 1.8, x + 4.8, y + 1.35, 0.9, 4);
        curX = x + 8.1;
        curY = y;
      } else if (step === 'bridge') {
        let x = curX + 1.5;
        const y = Math.max(-0.8, Math.min(1.4, curY));
        this.addPlatform(platforms, scene, 'moving', x + 0.8, y, {
          moveAxis: 'y',
          moveAmp: 0.75,
          moveSpeed: 2.0 + diff * 0.5,
          movePhase: 0,
        });
        this.addCollectible(collectibles, scene, 'coin', x + 0.8, y + 1.15);

        x += 2.8;
        this.addPlatform(platforms, scene, 'moving', x + 0.8, y + 0.2, {
          moveAxis: 'y',
          moveAmp: 0.8,
          moveSpeed: 2.2 + diff * 0.5,
          movePhase: Math.PI * 0.85,
        });
        this.addCollectible(collectibles, scene, 'jewel', x + 0.8, y + 1.3);

        x += 2.8;
        this.addPlatform(platforms, scene, 'grass-long', x + 1.0, y);
        curX = x + 2.1;
        curY = y;
      } else if (step === 'crates') {
        const x = curX + 1.5;
        const y = Math.max(-1.0, Math.min(1.4, curY));
        for (let i = 0; i < 3; i++) {
          this.addPlatform(platforms, scene, 'grass-large', x + 1.0 + i * 2.0, y);
        }
        this.addDecor(decors, scene, 'tree', x + 0.8, y, -0.75, 1.1);
        this.addCollectible(collectibles, scene, 'crate', x + 2.2, y);
        this.addCollectible(collectibles, scene, 'crate', x + 3.2, y);
        this.addCollectible(collectibles, scene, 'crate', x + 4.2, y);
        this.addCoinArc(collectibles, scene, x + 2.0, x + 4.5, y + 1.05, 0.6, 4);
        if (levelId >= 2) {
          this.addCollectible(collectibles, scene, 'heart', x + 5.2, y + 0.65);
        }
        curX = x + 6.1;
        curY = y;
      } else if (step === 'spikes') {
        const x = curX + 1.6;
        const y = Math.max(-1.0, Math.min(1.5, curY + 0.2));
        for (let i = 0; i < 3; i++) {
          this.addPlatform(platforms, scene, 'grass-large', x + 1.0 + i * 2.0, y);
        }
        this.addDecor(decors, scene, 'flowers', x + 0.7, y, -0.55, 0.9);
        this.addHazard(hazards, scene, 'trap-spikes', x + 2.5, y, { phase: 0 });
        if (levelId >= 4) {
          this.addHazard(hazards, scene, 'spike-block', x + 4.3, y + 1.85);
          this.addCollectible(collectibles, scene, 'coin', x + 4.3, y + 0.5);
        } else {
          this.addCoinArc(collectibles, scene, x + 1.8, x + 3.4, y + 1.1, 0.85, 3);
        }
        curX = x + 6.1;
        curY = y;
      } else {
        const x = curX + 1.5;
        const y = Math.max(-0.8, Math.min(1.2, curY));
        this.addPlatform(platforms, scene, 'grass-long', x + 1.0, y);
        this.addPlatform(platforms, scene, 'grass-long', x + 3.0, y);
        this.addPlatform(platforms, scene, 'grass-long', x + 5.4, y + 1.65);
        this.addCollectible(collectibles, scene, 'jewel', x + 5.4, y + 2.25);
        this.addPlatform(platforms, scene, 'grass-long', x + 5.4, y - 0.5);
        this.addCoinArc(collectibles, scene, x + 4.4, x + 6.4, y - 0.05, 0.4, 3);
        this.addPlatform(platforms, scene, 'grass-long', x + 8.1, y + 0.35);
        curX = x + 9.2;
        curY = y + 0.35;
      }
    }

    // Victory Sanctuary Platform + Goal Flag!
    const endStart = curX + 1.4;
    const endY = Math.max(-0.5, Math.min(1.0, curY));
    for (let i = 0; i < 4; i++) {
      this.addPlatform(platforms, scene, 'grass-large', endStart + 1.0 + i * 2.0, endY);
    }
    this.addDecor(decors, scene, 'tree', endStart + 1.0, endY, -0.75, 1.25);
    this.addDecor(decors, scene, 'flowers', endStart + 2.1, endY, -0.55, 1.0);
    this.addDecor(decors, scene, 'flowers', endStart + 5.4, endY, -0.55, 1.0);
    this.addDecor(decors, scene, 'treePine', endStart + 6.5, endY, -0.75, 1.25);

    const goalX = endStart + 4.0;
    this.addCollectible(collectibles, scene, 'goal', goalX, endY);
    this.addCoinArc(collectibles, scene, endStart + 1.0, goalX - 0.6, endY + 0.6, 0.9, 4);

    // Scenic sky clouds along entire level
    for (let cx = -4; cx <= goalX + 10; cx += 7.0) {
      this.addDecor(
        decors,
        scene,
        'cloud',
        cx + ((cx * 17) % 3),
        4.2 + ((cx * 13) % 2.4),
        -5.5 - ((cx * 7) % 3),
        1.5 + ((cx * 3) % 0.8),
        0.35,
      );
    }

    const totalCoins = collectibles.filter((c) => c.kind === 'coin').length;

    return {
      nextX: endStart + 8.0,
      endY,
      goalX,
      totalCoins,
      platforms,
      collectibles,
      hazards,
      decors,
    };
  }
}
