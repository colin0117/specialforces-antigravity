import { soundEngine } from './audio';
import {
  ENEMY_SCORES,
  GRENADE_CONFIG,
  PICKUP_SCORES,
  POWERUP_DURATIONS,
  SOLDIER_CLASSES,
  UPGRADES,
  WEAPONS
} from './config';
import { HudButtonRect, InputController } from './controls';
import { LEVELS } from './levels';
import { renderGame, RenderState } from './renderer';
import { getSessionHighScore, loadSettings, saveSessionHighScore, saveSettings } from './storage';
import {
  Bullet,
  CampaignState,
  DogAlly,
  Enemy,
  Explosion,
  ExtractionZone,
  FloatingText,
  GameSettings,
  Grenade,
  Hostage,
  LevelDefinition,
  MissionStats,
  Obstacle,
  Particle,
  Pickup,
  PickupKind,
  Player,
  ScreenMode,
  SoldierClassId,
  UpgradeId,
  VictorySequence,
  WeaponId,
  Wingman
} from './types';

export interface EngineCallbacks {
  onScreenChange: (screen: ScreenMode) => void;
  onFullscreenError?: (msg: string) => void;
}

export interface EngineOptions {
  autoStartLoop?: boolean;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private rootEl: HTMLElement;
  private callbacks: EngineCallbacks;

  public input: InputController;
  public settings: GameSettings;
  public screen: ScreenMode = 'title';
  public campaign: CampaignState;
  public lastMissionStats: MissionStats | null = null;
  public failureReason: string | null = null;

  private rafId = 0;
  private lastTimestamp = 0;
  private elapsedTime = 0;
  private nextEntityId = 1;

  private level: LevelDefinition = LEVELS[0];
  private obstacles: Obstacle[] = [];
  private pickups: Pickup[] = [];
  private player!: Player;
  private wingmen: Wingman[] = [];
  private dogs: DogAlly[] = [];
  private enemies: Enemy[] = [];
  private hostage: Hostage | null = null;
  private extractionZone: ExtractionZone | null = null;
  private bullets: Bullet[] = [];
  private grenades: Grenade[] = [];
  private explosions: Explosion[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];

  private cameraX = 0;
  private cameraY = 0;
  private cameraZoom = 1;
  private shakeTimer = 0;
  private shakeIntensity = 0;

  private missionTime = 0;
  private missionScoreStart = 0;
  private missionKills = 0;
  private missionTotalEnemies = 0;
  private missionPickups = 0;
  private lastCookTickStep = -1;
  private bossSupplyTimer = 18;
  private deploySplashTimer = 0;
  private victorySequence: VictorySequence | null = null;
  private chopperPulseTimer = 0;
  private currentWave = 1;
  private totalWaves = 1;
  private waveIntermissionTimer = 0;
  private waveBannerText = '';
  private waveBannerTimer = 0;

  private viewW = window.innerWidth;
  private viewH = window.innerHeight;
  private isPseudoFullscreen = false;

  constructor(
    canvas: HTMLCanvasElement,
    rootEl: HTMLElement,
    callbacks: EngineCallbacks,
    options: EngineOptions = {}
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
    this.rootEl = rootEl;
    this.callbacks = callbacks;

    this.settings = loadSettings();
    soundEngine.setMuted(this.settings.muted);

    this.input = new InputController(
      canvas,
      (btn) => this.handleHudButton(btn),
      () => soundEngine.unlock()
    );
    this.input.swapControls = this.settings.swapControls;
    this.input.showTouchControls = this.settings.showTouchControls;

    this.campaign = this.createFreshCampaign('commando');
    this.loadLevel(0, false);

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);
    document.addEventListener('fullscreenchange', this.handleFullscreenChange);
    this.handleResize();

    this.lastTimestamp = performance.now();
    if (options.autoStartLoop ?? true) {
      this.rafId = requestAnimationFrame(this.loop);
    }
  }

  /**
   * Deterministic simulation step used by headless automated tests.
   */
  public step(dt: number): void {
    this.elapsedTime += dt;
    if (this.screen === 'playing') {
      this.updateSimulation(dt);
    }
  }

  /**
   * Read-only state snapshot for Playwright E2E and automated assertions.
   */
  public getSnapshot() {
    return {
      screen: this.screen,
      levelIndex: this.level.index,
      levelName: this.level.name,
      biome: this.level.biome,
      player: {
        x: this.player.x,
        y: this.player.y,
        hp: this.player.hp,
        maxHp: this.player.maxHp,
        facingX: this.player.facingX,
        facingY: this.player.facingY,
        activeWeapon: this.player.activeWeapon,
        ownedWeapons: [...this.player.ownedWeapons],
        weaponAmmo: { ...this.player.weaponAmmo },
        grenades: this.player.grenades,
        activePowerup: this.player.activePowerup ? { ...this.player.activePowerup } : null
      },
      enemiesRemaining: this.enemies.length,
      wingmenCount: this.wingmen.length,
      dogsCount: this.dogs.length,
      pickupsCount: this.pickups.length,
      obstaclesCount: this.obstacles.length,
      hostage: this.hostage ? { ...this.hostage } : null,
      victoryPhase: this.victorySequence?.phase ?? null,
      playerBoarded: this.victorySequence?.playerBoarded ?? false,
      failureReason: this.failureReason,
      currentWave: this.currentWave,
      totalWaves: this.totalWaves,
      score: this.campaign.score,
      highScore: this.campaign.highScore,
      medals: this.campaign.medals,
      completedLevels: [...this.campaign.completedLevels]
    };
  }

  /**
   * Direct world access for deterministic headless simulation tests.
   */
  public getDebugWorld() {
    return {
      player: this.player,
      enemies: this.enemies,
      obstacles: this.obstacles,
      pickups: this.pickups,
      wingmen: this.wingmen,
      dogs: this.dogs,
      hostage: this.hostage,
      bullets: this.bullets,
      grenades: this.grenades,
      victorySequence: this.victorySequence
    };
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);
    document.removeEventListener('fullscreenchange', this.handleFullscreenChange);
    this.input.destroy();
  }

  private createEmptyAmmoMap(): Record<WeaponId, number> {
    return {
      pistol: 0,
      smg: 0,
      assault: 0,
      sniper: 0,
      rocket: 0
    };
  }

  private createFreshCampaign(soldierClass: SoldierClassId): CampaignState {
    const cls = SOLDIER_CLASSES[soldierClass];
    const ownedWeapons: WeaponId[] =
      cls.startWeapon === 'pistol' ? ['pistol'] : ['pistol', cls.startWeapon];
    const weaponAmmo = this.createEmptyAmmoMap();
    if (cls.startWeapon !== 'pistol') {
      weaponAmmo[cls.startWeapon] = cls.startAmmo;
    }
    return {
      soldierClass,
      currentLevelIndex: 0,
      completedLevels: [],
      score: 0,
      highScore: getSessionHighScore(),
      medals: 0,
      totalMedalsEarned: 0,
      upgrades: {
        vitality: 0,
        ammo_rig: 0,
        field_regen: 0,
        squad_backup: 0,
        bandolier: 0,
        boots: 0
      },
      ownedWeapons,
      activeWeapon: cls.startWeapon,
      weaponAmmo
    };
  }

  public startNewCampaign(soldierClass: SoldierClassId): void {
    soundEngine.unlock();
    this.campaign = this.createFreshCampaign(soldierClass);
    this.loadLevel(0, false);
    this.setScreen('mission_select');
  }

  public openMissionSelect(): void {
    this.input.resetAll();
    this.setScreen('mission_select');
  }

  public launchMission(levelIndex: number): void {
    soundEngine.unlock();
    this.campaign.currentLevelIndex = Math.max(0, Math.min(LEVELS.length - 1, levelIndex));
    this.loadLevel(this.campaign.currentLevelIndex, true);
    this.input.resetAll();
    this.deploySplashTimer = 2.9;
    this.setScreen('playing');
  }

  public beginMissionFromBriefing(): void {
    soundEngine.unlock();
    this.input.resetAll();
    this.deploySplashTimer = 2.9;
    this.setScreen('playing');
  }

  public retryCurrentLevel(): void {
    soundEngine.unlock();
    this.loadLevel(this.campaign.currentLevelIndex, true);
    this.input.resetAll();
    this.deploySplashTimer = 2.9;
    this.setScreen('playing');
  }

  public openBarracks(): void {
    this.setScreen('barracks');
  }

  public proceedToNextLevel(): void {
    const nextIdx = this.campaign.currentLevelIndex + 1;
    if (nextIdx >= LEVELS.length) {
      this.setScreen('campaign_victory');
      return;
    }
    this.launchMission(nextIdx);
  }

  public returnToTitle(): void {
    this.input.isCustomizing = false;
    this.input.resetAll();
    this.setScreen('title');
  }

  public abandonGame(): void {
    this.input.isCustomizing = false;
    this.input.resetAll();
    this.victorySequence = null;
    this.setScreen('title');
  }

  public resumeGame(): void {
    this.input.isCustomizing = false;
    this.input.resetAll();
    this.setScreen('playing');
  }

  public enterCustomizeControls(): void {
    this.input.resetAll();
    this.input.showTouchControls = true;
    this.input.isCustomizing = true;
    this.setScreen('customize_controls');
  }

  public exitCustomizeControls(): void {
    this.input.isCustomizing = false;
    this.input.resetAll();
    this.setScreen('playing');
  }

  public resetControlPositions(): void {
    this.input.resetCustomPositions();
  }

  public buyUpgrade(upgradeId: UpgradeId): boolean {
    const cfg = UPGRADES[upgradeId];
    const currentRank = this.campaign.upgrades[upgradeId];
    if (currentRank >= cfg.maxRank || this.campaign.medals < cfg.cost) {
      return false;
    }
    this.campaign.medals -= cfg.cost;
    this.campaign.upgrades[upgradeId] = currentRank + 1;
    soundEngine.playPickup(true);
    return true;
  }

  public updateSettings(patch: Partial<GameSettings>): void {
    this.settings = { ...this.settings, ...patch };
    soundEngine.setMuted(this.settings.muted);
    this.input.swapControls = this.settings.swapControls;
    this.input.showTouchControls = this.settings.showTouchControls;
    saveSettings(this.settings);
  }

  public isFullscreenActive(): boolean {
    return Boolean(document.fullscreenElement) || this.isPseudoFullscreen;
  }

  public async toggleFullscreen(): Promise<void> {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        this.isPseudoFullscreen = false;
      } else if (this.rootEl.requestFullscreen) {
        await this.rootEl.requestFullscreen();
      } else {
        // Fallback for iOS Safari / browsers without Fullscreen API
        this.isPseudoFullscreen = !this.isPseudoFullscreen;
        this.rootEl.classList.toggle('pseudo-fullscreen', this.isPseudoFullscreen);
        window.scrollTo(0, 1);
      }
    } catch {
      this.isPseudoFullscreen = !this.isPseudoFullscreen;
      this.rootEl.classList.toggle('pseudo-fullscreen', this.isPseudoFullscreen);
      this.callbacks.onFullscreenError?.(
        'Native fullscreen is restricted by this browser — switched to maximized viewport mode.'
      );
    }
    this.handleResize();
  }

  private handleFullscreenChange = (): void => {
    if (!document.fullscreenElement) {
      this.isPseudoFullscreen = false;
      this.rootEl.classList.remove('pseudo-fullscreen');
    }
    this.handleResize();
  };

  private handleHudButton(id: HudButtonRect['id']): void {
    if (id === 'fullscreen') {
      void this.toggleFullscreen();
    } else if (id === 'mute') {
      this.updateSettings({ muted: !this.settings.muted });
    } else if (id === 'pause') {
      if (this.screen === 'playing' && !this.victorySequence) {
        this.input.resetAll();
        this.setScreen('paused');
      } else if (this.screen === 'paused' || this.screen === 'customize_controls') {
        this.resumeGame();
      }
    }
  }

  private setScreen(mode: ScreenMode): void {
    this.screen = mode;
    this.callbacks.onScreenChange(mode);
  }

  private handleResize = (): void => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = Math.max(320, this.rootEl.clientWidth || window.innerWidth);
    this.viewH = Math.max(320, this.rootEl.clientHeight || window.innerHeight);
    this.canvas.width = Math.round(this.viewW * dpr);
    this.canvas.height = Math.round(this.viewH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Responsive zoom so both portrait phones and wide desktop monitors have fair battlefield visibility
    const minSide = Math.min(this.viewW, this.viewH);
    const isPortrait = this.viewH > this.viewW;
    if (isPortrait) {
      this.cameraZoom = Math.max(0.66, Math.min(0.95, minSide / 520));
    } else {
      this.cameraZoom = Math.max(0.75, Math.min(1.12, minSide / 620));
    }
  };

  public getCurrentLevel(): LevelDefinition {
    return this.level;
  }

  private loadLevel(levelIndex: number, resetCounters: boolean): void {
    const def = LEVELS[Math.max(0, Math.min(LEVELS.length - 1, levelIndex))];
    this.level = def;
    this.nextEntityId = 1;

    this.obstacles = def.obstacles.map((o) => ({
      ...o,
      id: this.nextEntityId++
    }));

    this.pickups = def.pickups.map((p, idx) => ({
      id: this.nextEntityId++,
      kind: p.kind,
      x: p.x,
      y: p.y,
      bobOffset: idx * 0.7
    }));

    const cls = SOLDIER_CLASSES[this.campaign.soldierClass];
    const up = this.campaign.upgrades;

    const maxHp = cls.maxHp + up.vitality * 25;
    const speed = cls.speed * (1 + up.boots * 0.14);
    const ammoMult = cls.ammoMultiplier * (1 + up.ammo_rig * 0.3);
    const maxGrenades = cls.maxGrenades + up.bandolier * 2;
    const regenPerSec =
      cls.baseRegenPerSec > 0
        ? cls.baseRegenPerSec + up.field_regen * 2.5
        : up.field_regen > 0
          ? 2.8 + (up.field_regen - 1) * 2.5
          : 0;

    // Copy owned weapon arsenal & ensure starting/carried ammo respects upgrades
    const ownedWeapons: WeaponId[] = [...this.campaign.ownedWeapons];
    if (!ownedWeapons.includes('pistol')) {
      ownedWeapons.unshift('pistol');
    }
    const weaponAmmo: Record<WeaponId, number> = { ...this.campaign.weaponAmmo };
    for (const wId of ownedWeapons) {
      if (wId === 'pistol') continue;
      const wCfg = WEAPONS[wId];
      const maxCap = Math.round(wCfg.baseMaxAmmo * ammoMult);
      const minStart = Math.round(wCfg.ammoPerPickup * 1.15 * (1 + up.ammo_rig * 0.25));
      if (wId === cls.startWeapon) {
        weaponAmmo[wId] = Math.min(maxCap, Math.max(weaponAmmo[wId], minStart));
      } else {
        weaponAmmo[wId] = Math.min(maxCap, weaponAmmo[wId]);
      }
    }

    let activeWeapon: WeaponId = this.campaign.activeWeapon;
    if (!ownedWeapons.includes(activeWeapon) || (activeWeapon !== 'pistol' && weaponAmmo[activeWeapon] <= 0)) {
      activeWeapon = ownedWeapons.find((w) => w !== 'pistol' && weaponAmmo[w] > 0) ?? 'pistol';
    }

    this.player = {
      x: def.playerStart.x,
      y: def.playerStart.y,
      radius: 15,
      facingX: 0,
      facingY: -1,
      hp: maxHp,
      maxHp,
      speed,
      regenPerSec,
      ownedWeapons,
      activeWeapon,
      weaponAmmo,
      maxAmmoMultiplier: ammoMult,
      grenades: maxGrenades,
      maxGrenades,
      fireCooldown: 0,
      activePowerup: null,
      invulnTimer: 0.6,
      walkPhase: 0,
      muzzleFlashTimer: 0,
      lockedTargetId: null
    };

    // Spawn hilltop base defenders (if level defines startingAllies) + upgraded starting Wingmen
    this.wingmen = [];
    this.dogs = [];
    if (def.startingAllies) {
      def.startingAllies.forEach((pt, idx) => {
        this.wingmen.push({
          id: this.nextEntityId++,
          x: pt.x,
          y: pt.y,
          radius: 13,
          facingX: pt.x >= def.playerStart.x ? 1 : -1,
          facingY: pt.y >= def.playerStart.y ? 1 : -1,
          hp: 140,
          maxHp: 140,
          fireCooldown: 0.25 + idx * 0.08,
          walkPhase: 0,
          muzzleFlashTimer: 0,
          slotIndex: idx,
          guardX: pt.x,
          guardY: pt.y
        });
      });
    }
    for (let i = 0; i < up.squad_backup; i++) {
      this.spawnWingman();
    }

    // Wave tracking for defend_waves missions
    this.currentWave = 1;
    this.totalWaves = def.totalWaves ?? 1;
    this.waveIntermissionTimer = 0;
    this.waveBannerText = '';
    this.waveBannerTimer = 0;
    this.failureReason = null;

    // Spawn enemies (auto-alerted immediately on defend_waves missions so they storm the hill!)
    this.enemies = def.enemies.map((sp) => {
      const e = this.createEnemy(sp.kind, sp.x, sp.y);
      if (def.objectiveType === 'defend_waves') {
        e.alerted = true;
      }
      return e;
    });

    this.hostage = def.hostageStart
      ? {
          x: def.hostageStart.x,
          y: def.hostageStart.y,
          radius: 13,
          freed: false,
          extracted: false,
          walkPhase: 0
        }
      : null;

    this.extractionZone = def.extractionZone ? { ...def.extractionZone } : null;

    this.bullets = [];
    this.grenades = [];
    this.explosions = [];
    this.particles = [];
    this.floatingTexts = [];

    this.cameraX = this.player.x;
    this.cameraY = this.player.y;
    this.shakeTimer = 0;
    this.lastCookTickStep = -1;
    this.bossSupplyTimer = 18;
    this.victorySequence = null;
    this.chopperPulseTimer = 0;

    if (resetCounters) {
      this.missionTime = 0;
      this.missionScoreStart = this.campaign.score;
      this.missionKills = 0;
      this.missionTotalEnemies = this.enemies.length;
      this.missionPickups = 0;
    }
  }

  private createEnemy(kind: Enemy['kind'], x: number, y: number): Enemy {
    if (kind === 'boss_tank') {
      return {
        id: this.nextEntityId++,
        kind,
        x,
        y,
        radius: 40,
        facingX: 0,
        facingY: 1,
        turretAngle: Math.PI / 2,
        hp: 1150,
        maxHp: 1150,
        speed: 62,
        fireCooldown: 1.4,
        burstRemaining: 0,
        burstTimer: 0,
        specialCooldown: 4.5,
        patrolOriginX: x,
        patrolOriginY: y,
        patrolAngle: 0,
        alerted: false,
        walkPhase: 0,
        hitFlashTimer: 0,
        muzzleFlashTimer: 0
      };
    }
    if (kind === 'siege_tank') {
      return {
        id: this.nextEntityId++,
        kind,
        x,
        y,
        radius: 30,
        facingX: 0,
        facingY: 1,
        turretAngle: Math.PI / 2,
        hp: 360,
        maxHp: 360,
        speed: 58,
        fireCooldown: 1.8,
        burstRemaining: 0,
        burstTimer: 0,
        specialCooldown: 99,
        patrolOriginX: x,
        patrolOriginY: y,
        patrolAngle: 0,
        alerted: true,
        walkPhase: 0,
        hitFlashTimer: 0,
        muzzleFlashTimer: 0
      };
    }
    if (kind === 'turret') {
      return {
        id: this.nextEntityId++,
        kind,
        x,
        y,
        radius: 22,
        facingX: 0,
        facingY: 1,
        turretAngle: Math.PI / 2,
        hp: 165,
        maxHp: 165,
        speed: 0,
        fireCooldown: 1.2,
        burstRemaining: 0,
        burstTimer: 0,
        specialCooldown: 99,
        patrolOriginX: x,
        patrolOriginY: y,
        patrolAngle: 0,
        alerted: false,
        walkPhase: 0,
        hitFlashTimer: 0,
        muzzleFlashTimer: 0
      };
    }
    if (kind === 'grenadier') {
      return {
        id: this.nextEntityId++,
        kind,
        x,
        y,
        radius: 15,
        facingX: 0,
        facingY: 1,
        turretAngle: 0,
        hp: 82,
        maxHp: 82,
        speed: 78,
        fireCooldown: 1.5,
        burstRemaining: 0,
        burstTimer: 0,
        specialCooldown: 3.8,
        patrolOriginX: x,
        patrolOriginY: y,
        patrolAngle: Math.random() * Math.PI * 2,
        alerted: false,
        walkPhase: 0,
        hitFlashTimer: 0,
        muzzleFlashTimer: 0
      };
    }
    return {
      id: this.nextEntityId++,
      kind: 'rifleman',
      x,
      y,
      radius: 14,
      facingX: 0,
      facingY: 1,
      turretAngle: 0,
      hp: 58,
      maxHp: 58,
      speed: 92,
      fireCooldown: 1.1 + Math.random() * 0.7,
      burstRemaining: 0,
      burstTimer: 0,
      specialCooldown: 99,
      patrolOriginX: x,
      patrolOriginY: y,
      patrolAngle: Math.random() * Math.PI * 2,
      alerted: false,
      walkPhase: 0,
      hitFlashTimer: 0,
      muzzleFlashTimer: 0
    };
  }

  private spawnWingman(): void {
    if (this.wingmen.length >= 3) {
      // Heal existing wingmen instead of over-stacking
      for (const w of this.wingmen) {
        w.hp = w.maxHp;
      }
      this.addFloatingText(this.player.x, this.player.y - 26, 'SQUAD HEALED!', '#56b4ff');
      return;
    }
    const slotIndex = this.wingmen.length;
    const offsetAngle = slotIndex * 2.1 + 1.2;
    this.wingmen.push({
      id: this.nextEntityId++,
      x: this.player.x + Math.cos(offsetAngle) * 44,
      y: this.player.y + Math.sin(offsetAngle) * 44,
      radius: 13,
      facingX: this.player.facingX,
      facingY: this.player.facingY,
      hp: 95,
      maxHp: 95,
      fireCooldown: 0.3,
      walkPhase: 0,
      muzzleFlashTimer: 0,
      slotIndex
    });
  }

  private spawnDog(): void {
    if (this.dogs.length >= 1) {
      this.dogs[0].hp = this.dogs[0].maxHp;
      this.addFloatingText(this.player.x, this.player.y - 26, 'K9 HEALED!', '#ffb84d');
      return;
    }
    this.dogs.push({
      id: this.nextEntityId++,
      x: this.player.x - 32,
      y: this.player.y + 24,
      radius: 11,
      facingX: this.player.facingX,
      facingY: this.player.facingY,
      hp: 90,
      maxHp: 90,
      attackCooldown: 0,
      biteAnimTimer: 0,
      walkPhase: 0
    });
    soundEngine.playDogBark();
  }

  private addScore(points: number, worldX?: number, worldY?: number, label?: string): void {
    this.campaign.score += points;
    if (this.campaign.score > this.campaign.highScore) {
      this.campaign.highScore = saveSessionHighScore(this.campaign.score);
    }
    if (worldX !== undefined && worldY !== undefined) {
      this.addFloatingText(worldX, worldY, label ?? `+${points}`, '#ffe169');
    }
  }

  private addFloatingText(x: number, y: number, text: string, color: string): void {
    this.floatingTexts.push({ x, y, text, color, life: 1.05, maxLife: 1.05 });
  }

  private triggerShake(intensity: number, duration: number): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  private loop = (timestamp: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, (timestamp - this.lastTimestamp) / 1000));
    this.lastTimestamp = timestamp;
    this.elapsedTime += dt;

    if (this.screen === 'playing') {
      this.updateSimulation(dt);
    } else if (this.screen === 'title' || this.screen === 'mission_select' || this.screen === 'briefing') {
      // Gentle scenic camera drift on background menus
      this.cameraX = this.level.width * 0.5 + Math.sin(this.elapsedTime * 0.25) * 180;
      this.cameraY = this.level.height * 0.65 + Math.cos(this.elapsedTime * 0.2) * 110;
    }

    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private updateSimulation(dt: number): void {
    if (this.victorySequence) {
      this.updateVictorySequence(dt);
      this.updateEffects(dt);
      return;
    }

    this.missionTime += dt;
    this.deploySplashTimer = Math.max(0, this.deploySplashTimer - dt);
    this.waveBannerTimer = Math.max(0, this.waveBannerTimer - dt);
    this.input.update(dt, this.player.grenades > 0);

    this.updatePlayer(dt);
    this.updateWingmen(dt);
    this.updateDogs(dt);
    this.updateHostage(dt);
    this.updateEnemies(dt);
    this.updateBullets(dt);
    this.updateGrenades(dt);
    this.updateBurningObstacles(dt);
    this.updatePickups();
    this.updateEffects(dt);
    this.updateBossSupplyDrops(dt);
    this.updateWaveDefense(dt);
    this.updateCamera(dt);

    this.checkMissionStatus();
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.muzzleFlashTimer = Math.max(0, p.muzzleFlashTimer - dt);

    if (p.activePowerup) {
      p.activePowerup.remaining -= dt;
      if (p.activePowerup.remaining <= 0) {
        p.activePowerup = null;
      }
    }

    // Passive auto-heal (Medic or Field Auto-Heal upgrade)
    if (p.regenPerSec > 0 && p.hp < p.maxHp) {
      p.hp = Math.min(p.maxHp, p.hp + p.regenPerSec * dt);
    }

    // Cycle weapon button / Q / E / Tab
    if (this.input.consumeWeaponCycle()) {
      this.cyclePlayerWeapon();
    }

    const move = this.input.getMoveVector();
    const mag = Math.hypot(move.x, move.y);
    const aimVec = this.input.getAimVector();
    const aimMag = Math.hypot(aimVec.x, aimVec.y);

    if (mag > 0.05) {
      // Unrestricted 360-degree movement
      const dirX = move.x / mag;
      const dirY = move.y / mag;
      // Rotate gun with movement ONLY when not manually rotating the Aim Scope stick
      if (aimMag <= 0.05) {
        p.facingX = dirX;
        p.facingY = dirY;
      }

      const moveDist = p.speed * Math.min(1, mag) * dt;
      this.moveEntityWithCollision(p, dirX * moveDist, dirY * moveDist);
      p.walkPhase += dt * Math.min(1, mag);
    }

    // Aim Scope Stick rotates the gun freely in 360° independent of movement!
    if (aimMag > 0.05) {
      p.facingX = aimVec.x / aimMag;
      p.facingY = aimVec.y / aimMag;
    }

    // Auto-Aim power-up locks gun angle onto nearest visible enemy
    p.lockedTargetId = null;
    let aimX = p.facingX;
    let aimY = p.facingY;
    if (p.activePowerup?.kind === 'auto_aim') {
      const target = this.findNearestVisibleEnemy(p.x, p.y, 620);
      if (target) {
        p.lockedTargetId = target.id;
        const dx = target.x - p.x;
        const dy = target.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        aimX = dx / d;
        aimY = dy / d;
        p.facingX = aimX;
        p.facingY = aimY;
      }
    }

    // Auto-fire whenever a bad guy is in the gun's line of fire (plus Auto-Fire overdrive or manual shot!)
    const activeWep = this.getEffectiveWeaponId();
    const effectiveRange = this.getEffectiveWeaponRange(activeWep);
    const enemyInSight = this.hasEnemyInAimLine(p.x, p.y, aimX, aimY, effectiveRange);
    const manualShot = this.input.isManualFirePressed() || this.input.consumeManualShot();
    const wantsToShoot = enemyInSight || p.activePowerup?.kind === 'auto_shoot' || manualShot;
    if (wantsToShoot && p.fireCooldown <= 0) {
      this.firePlayerWeapon(aimX, aimY);
    }

    // Grenade cooking ticks
    const cook = this.input.getGrenadeCookState();
    if (cook.cooking && p.grenades > 0) {
      const tickStep = Math.floor(cook.heldTime * 4.5);
      if (tickStep !== this.lastCookTickStep) {
        this.lastCookTickStep = tickStep;
        soundEngine.playGrenadeTick(cook.fuseRemaining < 0.7);
      }
    } else {
      this.lastCookTickStep = -1;
    }

    // Pending grenade throw (either tap, cooked release, or safety auto-throw!)
    const pendingThrow = this.input.consumeGrenadeThrow();
    if (pendingThrow && p.grenades > 0) {
      p.grenades -= 1;
      this.throwGrenade(p.x, p.y, aimX, aimY, pendingThrow.distance, pendingThrow.fuse, true);
    }
  }

  private cyclePlayerWeapon(): void {
    const p = this.player;
    if (p.ownedWeapons.length <= 1) {
      this.addFloatingText(p.x, p.y - 26, 'ONLY PISTOL OWNED', '#cfd8d3');
      return;
    }
    const idx = p.ownedWeapons.indexOf(p.activeWeapon);
    const nextIdx = (idx + 1) % p.ownedWeapons.length;
    p.activeWeapon = p.ownedWeapons[nextIdx];
    const wCfg = WEAPONS[p.activeWeapon];
    soundEngine.playPickup(false);
    this.addFloatingText(p.x, p.y - 26, wCfg.shortName, wCfg.color);
  }

  private getEffectiveWeaponId(): WeaponId {
    const p = this.player;
    const freeAmmo = p.activePowerup?.kind === 'auto_shoot';
    if (p.activeWeapon !== 'pistol' && (p.weaponAmmo[p.activeWeapon] > 0 || freeAmmo)) {
      return p.activeWeapon;
    }
    return 'pistol';
  }

  private getEffectiveWeaponRange(weaponId: WeaponId): number {
    const wCfg = WEAPONS[weaponId];
    if (weaponId === 'sniper') {
      const screenDiagWorld = Math.hypot(this.viewW, this.viewH) / Math.max(0.4, this.cameraZoom);
      return Math.max(wCfg.range, screenDiagWorld);
    }
    return wCfg.range;
  }

  private hasEnemyInAimLine(x: number, y: number, dirX: number, dirY: number, maxRange: number): boolean {
    const step = 14;
    for (let d = 24; d <= maxRange; d += step) {
      const px = x + dirX * d;
      const py = y + dirY * d;
      for (const obs of this.obstacles) {
        if (!obs.blocksBullets) continue;
        if (px >= obs.x && px <= obs.x + obs.w && py >= obs.y && py <= obs.y + obs.h) {
          return false;
        }
      }
      for (const e of this.enemies) {
        if (Math.hypot(px - e.x, py - e.y) <= e.radius + 7) {
          return true;
        }
      }
    }
    return false;
  }

  private firePlayerWeapon(dirX: number, dirY: number): void {
    const p = this.player;
    const freeAmmo = p.activePowerup?.kind === 'auto_shoot';
    const weaponId = this.getEffectiveWeaponId();

    if (weaponId !== 'pistol' && !freeAmmo) {
      p.weaponAmmo[weaponId] = Math.max(0, p.weaponAmmo[weaponId] - 1);
      // Auto-switch cleanly to pistol if the current gun just ran dry
      if (p.weaponAmmo[weaponId] === 0 && p.activeWeapon === weaponId) {
        p.activeWeapon = 'pistol';
        this.addFloatingText(p.x, p.y - 26, 'OUT OF AMMO → PISTOL', '#ffe37b');
      }
    }

    const wCfg = WEAPONS[weaponId];
    p.fireCooldown = freeAmmo ? wCfg.fireInterval * 0.78 : wCfg.fireInterval;
    p.muzzleFlashTimer = 0.06;

    const baseAngle = Math.atan2(dirY, dirX);
    const spread = (Math.random() - 0.5) * wCfg.spreadRad;
    const a = baseAngle + spread;
    const spawnX = p.x + Math.cos(baseAngle) * 20;
    const spawnY = p.y + Math.sin(baseAngle) * 20;
    const effectiveRange = this.getEffectiveWeaponRange(weaponId);

    this.bullets.push({
      id: this.nextEntityId++,
      fromPlayer: true,
      weaponId,
      x: spawnX,
      y: spawnY,
      vx: Math.cos(a) * wCfg.bulletSpeed,
      vy: Math.sin(a) * wCfg.bulletSpeed,
      damage: wCfg.damage,
      traveled: 0,
      maxRange: effectiveRange,
      piercing: wCfg.piercing,
      explosiveRadius: wCfg.explosiveRadius,
      hitIds: new Set<number>(),
      color: wCfg.color
    });

    soundEngine.playShoot(weaponId);

    // Subtle brass casing particle
    const sideAngle = baseAngle + Math.PI / 2 + (Math.random() - 0.5) * 0.5;
    this.particles.push({
      x: p.x + Math.cos(baseAngle) * 8,
      y: p.y + Math.sin(baseAngle) * 8,
      vx: Math.cos(sideAngle) * (40 + Math.random() * 40),
      vy: Math.sin(sideAngle) * (40 + Math.random() * 40),
      size: 2.3,
      color: '#f7d154',
      alpha: 0.9,
      life: 0.35,
      maxLife: 0.35
    });
  }

  private throwGrenade(
    fromX: number,
    fromY: number,
    dirX: number,
    dirY: number,
    distance: number,
    fuse: number,
    fromPlayer: boolean
  ): void {
    const targetX = Math.max(30, Math.min(this.level.width - 30, fromX + dirX * distance));
    const targetY = Math.max(30, Math.min(this.level.height - 30, fromY + dirY * distance));
    const flightDuration = Math.max(0.28, Math.min(0.68, distance / 520));
    this.grenades.push({
      id: this.nextEntityId++,
      fromPlayer,
      startX: fromX,
      startY: fromY,
      targetX,
      targetY,
      x: fromX,
      y: fromY,
      height: 0,
      elapsed: 0,
      flightDuration,
      fuseRemaining: Math.max(flightDuration * 0.85, fuse),
      blastRadius: fromPlayer ? GRENADE_CONFIG.blastRadius : 72,
      damage: fromPlayer ? GRENADE_CONFIG.playerDamage : GRENADE_CONFIG.enemyDamage
    });
    soundEngine.playThrow();
  }

  private updateWingmen(dt: number): void {
    for (let i = this.wingmen.length - 1; i >= 0; i--) {
      const w = this.wingmen[i];
      w.fireCooldown = Math.max(0, w.fireCooldown - dt);
      w.muzzleFlashTimer = Math.max(0, w.muzzleFlashTimer - dt);

      // Medic class or regen upgrade heals nearby wingmen slowly too!
      if (this.player.regenPerSec > 0 && w.hp < w.maxHp) {
        w.hp = Math.min(w.maxHp, w.hp + this.player.regenPerSec * 0.65 * dt);
      }

      // Follow formation spot slightly behind player, OR guard assigned hilltop post on Defend the Hill!
      let goalX: number;
      let goalY: number;
      if (w.guardX !== undefined && w.guardY !== undefined) {
        goalX = w.guardX;
        goalY = w.guardY;
      } else {
        const formAngle =
          Math.atan2(-this.player.facingY, -this.player.facingX) + (w.slotIndex % 2 === 0 ? 0.65 : -0.65);
        goalX = this.player.x + Math.cos(formAngle) * 58;
        goalY = this.player.y + Math.sin(formAngle) * 58;
      }
      const dx = goalX - w.x;
      const dy = goalY - w.y;
      const dist = Math.hypot(dx, dy);

      if (dist > 18) {
        const step = Math.min(dist, this.player.speed * 1.05 * dt);
        this.moveEntityWithCollision(w, (dx / dist) * step, (dy / dist) * step);
        w.walkPhase += dt;
      }

      // Engage nearest enemy in sight
      const sightRange = w.guardX !== undefined ? 480 : 410;
      const target = this.findNearestVisibleEnemy(w.x, w.y, sightRange);
      if (target) {
        const tx = target.x - w.x;
        const ty = target.y - w.y;
        const td = Math.hypot(tx, ty) || 1;
        w.facingX = tx / td;
        w.facingY = ty / td;

        if (w.fireCooldown <= 0) {
          w.fireCooldown = 0.28;
          w.muzzleFlashTimer = 0.05;
          const a = Math.atan2(ty, tx) + (Math.random() - 0.5) * 0.08;
          this.bullets.push({
            id: this.nextEntityId++,
            fromPlayer: true,
            weaponId: 'smg',
            x: w.x + Math.cos(a) * 16,
            y: w.y + Math.sin(a) * 16,
            vx: Math.cos(a) * 600,
            vy: Math.sin(a) * 600,
            damage: 14,
            traveled: 0,
            maxRange: 430,
            piercing: false,
            explosiveRadius: 0,
            hitIds: new Set<number>(),
            color: '#7cc6ff'
          });
          soundEngine.playShoot('smg');
        }
      } else if (dist > 18) {
        w.facingX = dx / dist;
        w.facingY = dy / dist;
      }

      if (w.hp <= 0) {
        this.spawnHitBurst(w.x, w.y, '#56b4ff', 14);
        this.addFloatingText(w.x, w.y - 12, 'ALLY DOWN!', '#ff766b');
        this.wingmen.splice(i, 1);
      }
    }
  }

  private updateDogs(dt: number): void {
    // Engage enemies within roughly a third of pistol range around the soldier!
    const engageRadius = Math.round(WEAPONS.pistol.range / 3) + 12;

    for (let i = this.dogs.length - 1; i >= 0; i--) {
      const dog = this.dogs[i];
      dog.attackCooldown = Math.max(0, dog.attackCooldown - dt);
      dog.biteAnimTimer = Math.max(0, dog.biteAnimTimer - dt);

      if (this.player.regenPerSec > 0 && dog.hp < dog.maxHp) {
        dog.hp = Math.min(dog.maxHp, dog.hp + this.player.regenPerSec * 0.7 * dt);
      }

      // Look for closest enemy within close defense range of player (or right next to dog)
      let targetIdx = -1;
      let bestDist = Infinity;
      for (let ei = 0; ei < this.enemies.length; ei++) {
        const e = this.enemies[ei];
        const distToPlayer = Math.hypot(e.x - this.player.x, e.y - this.player.y);
        const distToDog = Math.hypot(e.x - dog.x, e.y - dog.y);
        if (distToPlayer <= engageRadius + e.radius || distToDog <= engageRadius * 0.9) {
          if (distToDog < bestDist) {
            bestDist = distToDog;
            targetIdx = ei;
          }
        }
      }

      if (targetIdx !== -1) {
        const target = this.enemies[targetIdx];
        const dx = target.x - dog.x;
        const dy = target.y - dog.y;
        const dist = Math.hypot(dx, dy) || 1;
        dog.facingX = dx / dist;
        dog.facingY = dy / dist;

        const biteRange = dog.radius + target.radius + 10;
        if (dist > biteRange) {
          const chargeSpeed = this.player.speed * 1.48;
          this.moveEntityWithCollision(dog, (dx / dist) * chargeSpeed * dt, (dy / dist) * chargeSpeed * dt);
          dog.walkPhase += dt * 1.8;
        } else if (dog.attackCooldown <= 0) {
          dog.attackCooldown = 0.55;
          dog.biteAnimTimer = 0.16;
          soundEngine.playDogBark();
          this.damageEnemy(targetIdx, 28);
        }
      } else {
        // Trot loyally beside/slightly ahead-left of the player
        const followAngle = Math.atan2(-this.player.facingY, -this.player.facingX) - 0.9;
        const goalX = this.player.x + Math.cos(followAngle) * 44;
        const goalY = this.player.y + Math.sin(followAngle) * 44;
        const dx = goalX - dog.x;
        const dy = goalY - dog.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 14) {
          const runSpeed = this.player.speed * 1.25;
          const step = Math.min(dist, runSpeed * dt);
          this.moveEntityWithCollision(dog, (dx / dist) * step, (dy / dist) * step);
          dog.facingX = dx / dist;
          dog.facingY = dy / dist;
          dog.walkPhase += dt * 1.3;
        }
      }

      if (dog.hp <= 0) {
        this.spawnHitBurst(dog.x, dog.y, '#e8a848', 12);
        this.addFloatingText(dog.x, dog.y - 12, 'K9 DOWN!', '#ff766b');
        this.dogs.splice(i, 1);
      }
    }
  }

  private updateBurningObstacles(dt: number): void {
    // Snapshot burning obstacles so chain-reaction explosions splicing `this.obstacles` never invalidate indices
    const burning = this.obstacles.filter(
      (obs) => (obs.kind === 'barrel' || obs.kind === 'car' || obs.kind === 'lorry') && obs.hp < obs.maxHp
    );
    for (const obs of burning) {
      const idx = this.obstacles.indexOf(obs);
      if (idx === -1) continue;

      const dmgRatio = 1 - obs.hp / obs.maxHp;
      // Rising smoke & embers proportional to how close it is to exploding
      if (Math.random() < (0.14 + dmgRatio * 0.55) * (dt * 60)) {
        const cx = obs.x + obs.w * (0.3 + Math.random() * 0.4);
        const cy = obs.y + obs.h * (0.3 + Math.random() * 0.4);
        const isEmber = Math.random() < 0.35 + dmgRatio * 0.35;
        this.particles.push({
          x: cx,
          y: cy,
          vx: (Math.random() - 0.5) * 26,
          vy: -24 - Math.random() * (36 + dmgRatio * 48),
          size: isEmber ? 2.5 + dmgRatio * 3.5 : 4 + dmgRatio * 5.5,
          color: isEmber ? (Math.random() < 0.5 ? '#ff7b24' : '#ffe066') : '#383d40',
          alpha: isEmber ? 0.95 : 0.6,
          life: 0.35 + Math.random() * 0.35,
          maxLife: 0.7
        });
      }

      // Critically burning vehicles/barrels slowly cook off and explode!
      if (obs.hp < obs.maxHp * 0.2) {
        const currentIdx = this.obstacles.indexOf(obs);
        if (currentIdx !== -1) {
          this.damageObstacle(currentIdx, 7 * dt);
        }
      }
    }
  }

  private updateHostage(dt: number): void {
    const h = this.hostage;
    if (!h || h.extracted) return;

    const distToPlayer = Math.hypot(this.player.x - h.x, this.player.y - h.y);
    if (!h.freed && distToPlayer < 48) {
      h.freed = true;
      soundEngine.playPickup(true);
      this.addScore(500, h.x, h.y - 24, 'HOSTAGE FREED! +500');
    }

    if (h.freed) {
      if (distToPlayer > 44) {
        const dx = this.player.x - h.x;
        const dy = this.player.y - h.y;
        const step = Math.min(distToPlayer - 38, this.player.speed * 0.96 * dt);
        this.moveEntityWithCollision(h, (dx / distToPlayer) * step, (dy / distToPlayer) * step);
        h.walkPhase += dt;
      }

      if (this.extractionZone) {
        const dZone = Math.hypot(h.x - this.extractionZone.x, h.y - this.extractionZone.y);
        const pZone = Math.hypot(this.player.x - this.extractionZone.x, this.player.y - this.extractionZone.y);
        if (dZone < this.extractionZone.radius || (pZone < this.extractionZone.radius && distToPlayer < 95)) {
          h.extracted = true;
          this.addScore(500, this.extractionZone.x, this.extractionZone.y - 20, 'EXTRACTED! +500');
        }
      }
    }
  }

  private updateEnemies(dt: number): void {
    for (const e of this.enemies) {
      e.fireCooldown = Math.max(0, e.fireCooldown - dt);
      e.specialCooldown = Math.max(0, e.specialCooldown - dt);
      e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
      e.muzzleFlashTimer = Math.max(0, e.muzzleFlashTimer - dt);

      // Pick nearest target (player or wingman)
      let targetX = this.player.x;
      let targetY = this.player.y;
      let dist = Math.hypot(targetX - e.x, targetY - e.y);
      for (const w of this.wingmen) {
        const dw = Math.hypot(w.x - e.x, w.y - e.y);
        if (dw < dist * 0.85) {
          dist = dw;
          targetX = w.x;
          targetY = w.y;
        }
      }

      const aggroRange = e.kind === 'boss_tank' ? 680 : e.kind === 'turret' ? 500 : 470;
      const hasLOS = dist < aggroRange && this.hasLineOfSight(e.x, e.y, targetX, targetY);
      if (hasLOS || dist < 240) {
        e.alerted = true;
      }

      if (!e.alerted) {
        // Gentle idle patrol for infantry
        if (e.speed > 0 && e.kind !== 'boss_tank') {
          e.patrolAngle += dt * 0.7;
          const px = e.patrolOriginX + Math.cos(e.patrolAngle) * 45;
          const py = e.patrolOriginY + Math.sin(e.patrolAngle) * 30;
          const pdx = px - e.x;
          const pdy = py - e.y;
          const pd = Math.hypot(pdx, pdy);
          if (pd > 4) {
            this.moveEntityWithCollision(e, (pdx / pd) * e.speed * 0.4 * dt, (pdy / pd) * e.speed * 0.4 * dt);
            e.facingX = pdx / pd;
            e.facingY = pdy / pd;
            e.walkPhase += dt * 0.5;
          }
        }
        continue;
      }

      const toX = (targetX - e.x) / (dist || 1);
      const toY = (targetY - e.y) / (dist || 1);

      if (e.kind === 'boss_tank') {
        this.updateBossTankAI(e, dt, toX, toY, dist, hasLOS);
        continue;
      }

      if (e.kind === 'siege_tank') {
        this.updateSiegeTankAI(e, dt, toX, toY, dist);
        continue;
      }

      if (e.kind === 'turret') {
        e.turretAngle = Math.atan2(toY, toX);
        if (hasLOS && dist < 480 && e.fireCooldown <= 0) {
          e.burstRemaining = 3;
          e.burstTimer = 0;
          e.fireCooldown = 1.65;
        }
        if (e.burstRemaining > 0) {
          e.burstTimer -= dt;
          if (e.burstTimer <= 0) {
            e.burstRemaining -= 1;
            e.burstTimer = 0.14;
            e.muzzleFlashTimer = 0.07;
            this.spawnEnemyBullet(e.x, e.y, e.turretAngle + (Math.random() - 0.5) * 0.08, 390, 14, 520);
          }
        }
        continue;
      }

      // Infantry AI (Rifleman & Grenadier)
      e.facingX = toX;
      e.facingY = toY;
      const flag = this.level.flagPosition;
      if (flag && this.level.objectiveType === 'defend_waves') {
        // On Defend the Flag, attackers actively push toward the hilltop flag while firing at defenders!
        const fdx = flag.x - e.x;
        const fdy = flag.y - e.y;
        const fdist = Math.hypot(fdx, fdy) || 1;
        this.moveEntityWithCollision(e, (fdx / fdist) * e.speed * dt, (fdy / fdist) * e.speed * dt);
        e.walkPhase += dt;
      } else {
        const desiredDist = e.kind === 'grenadier' ? 270 : 210;
        if (dist > desiredDist || !hasLOS) {
          this.moveEntityWithCollision(e, toX * e.speed * dt, toY * e.speed * dt);
          e.walkPhase += dt;
        } else if (dist < 120) {
          this.moveEntityWithCollision(e, -toX * e.speed * 0.7 * dt, -toY * e.speed * 0.7 * dt);
          e.walkPhase += dt;
        } else {
          // Light tactical strafe
          const strafeDir = e.id % 2 === 0 ? 1 : -1;
          this.moveEntityWithCollision(
            e,
            -toY * strafeDir * e.speed * 0.45 * dt,
            toX * strafeDir * e.speed * 0.45 * dt
          );
          e.walkPhase += dt * 0.6;
        }
      }

      // Grenadier lobbed explosive
      if (e.kind === 'grenadier' && dist < 390 && dist > 130 && e.specialCooldown <= 0) {
        e.specialCooldown = 4.6 + Math.random() * 1.4;
        this.throwGrenade(e.x, e.y, toX, toY, Math.min(340, dist), 1.35, false);
      }

      // Standard rifle bursts
      if (hasLOS && dist < 440 && e.fireCooldown <= 0) {
        e.burstRemaining = e.kind === 'rifleman' ? 2 : 1;
        e.burstTimer = 0;
        e.fireCooldown = e.kind === 'rifleman' ? 1.35 + Math.random() * 0.5 : 1.7;
      }

      if (e.burstRemaining > 0) {
        e.burstTimer -= dt;
        if (e.burstTimer <= 0) {
          e.burstRemaining -= 1;
          e.burstTimer = 0.18;
          e.muzzleFlashTimer = 0.06;
          const aim = Math.atan2(toY, toX) + (Math.random() - 0.5) * 0.14;
          this.spawnEnemyBullet(e.x, e.y, aim, 340, 11, 450);
        }
      }
    }
  }

  private updateSiegeTankAI(e: Enemy, dt: number, toX: number, toY: number, dist: number): void {
    const targetAngle = Math.atan2(toY, toX);
    let diff = targetAngle - e.turretAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    e.turretAngle += Math.sign(diff) * Math.min(Math.abs(diff), 2.0 * dt);

    // Advance steadily toward the hilltop fortress/player up to siege firing range
    if (dist > 250) {
      e.facingX = toX;
      e.facingY = toY;
      this.moveEntityWithCollision(e, toX * e.speed * dt, toY * e.speed * dt);
    }

    // Fire heavy explosive cannon shells that blast right through fortress walls!
    if (dist < 620 && e.fireCooldown <= 0) {
      e.fireCooldown = 2.45;
      e.muzzleFlashTimer = 0.12;
      this.bullets.push({
        id: this.nextEntityId++,
        fromPlayer: false,
        weaponId: 'rocket',
        x: e.x + Math.cos(e.turretAngle) * 34,
        y: e.y + Math.sin(e.turretAngle) * 34,
        vx: Math.cos(e.turretAngle) * 390,
        vy: Math.sin(e.turretAngle) * 390,
        damage: 34,
        traveled: 0,
        maxRange: 640,
        piercing: false,
        explosiveRadius: 62,
        hitIds: new Set<number>(),
        color: '#ff5232'
      });
      soundEngine.playShoot('rocket');
    }
  }

  private updateBossTankAI(
    e: Enemy,
    dt: number,
    toX: number,
    toY: number,
    dist: number,
    hasLOS: boolean
  ): void {
    const targetAngle = Math.atan2(toY, toX);
    // Smoothly turn turret toward player
    let diff = targetAngle - e.turretAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    e.turretAngle += Math.sign(diff) * Math.min(Math.abs(diff), 2.1 * dt);

    // Patrol horizontally & stalk gently inside the north plaza
    e.patrolAngle += dt * 0.55;
    const goalX = 980 + Math.sin(e.patrolAngle) * 320;
    const goalY = 290 + Math.cos(e.patrolAngle * 1.3) * 85;
    const dx = goalX - e.x;
    const dy = goalY - e.y;
    const d = Math.hypot(dx, dy);
    if (d > 10) {
      this.moveEntityWithCollision(e, (dx / d) * e.speed * dt, (dy / d) * e.speed * dt);
      e.facingX = dx / d;
      e.facingY = dy / d;
    }

    const enraged = e.hp < e.maxHp * 0.5;

    // Twin cannon fan burst
    if (hasLOS && dist < 640 && e.fireCooldown <= 0) {
      e.fireCooldown = enraged ? 1.25 : 1.75;
      e.muzzleFlashTimer = 0.12;
      const shots = enraged ? 5 : 3;
      for (let i = 0; i < shots; i++) {
        const offset = (i - (shots - 1) / 2) * 0.15;
        this.spawnEnemyBullet(
          e.x + Math.cos(e.turretAngle) * 44,
          e.y + Math.sin(e.turretAngle) * 44,
          e.turretAngle + offset,
          410,
          16,
          640
        );
      }
      soundEngine.playShoot('rocket');
    }

    // Telegraphed mortar barrage
    if (dist < 650 && e.specialCooldown <= 0) {
      e.specialCooldown = enraged ? 3.4 : 4.8;
      const mortars = enraged ? 3 : 2;
      for (let i = 0; i < mortars; i++) {
        const spreadX = (Math.random() - 0.5) * 160;
        const spreadY = (Math.random() - 0.5) * 160;
        const mx = this.player.x + spreadX - e.x;
        const my = this.player.y + spreadY - e.y;
        const md = Math.hypot(mx, my) || 1;
        this.throwGrenade(e.x, e.y, mx / md, my / md, Math.min(540, md), 1.45 + i * 0.18, false);
      }
    }
  }

  private spawnEnemyBullet(
    x: number,
    y: number,
    angle: number,
    speed: number,
    damage: number,
    maxRange: number
  ): void {
    this.bullets.push({
      id: this.nextEntityId++,
      fromPlayer: false,
      weaponId: 'enemy',
      x: x + Math.cos(angle) * 18,
      y: y + Math.sin(angle) * 18,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      damage,
      traveled: 0,
      maxRange,
      piercing: false,
      explosiveRadius: 0,
      hitIds: new Set<number>(),
      color: '#ff694a'
    });
    soundEngine.playShoot('enemy');
  }

  private updateBullets(dt: number): void {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      const stepX = b.vx * dt;
      const stepY = b.vy * dt;
      b.x += stepX;
      b.y += stepY;
      b.traveled += Math.hypot(stepX, stepY);

      let remove =
        b.traveled >= b.maxRange ||
        b.x < 0 ||
        b.y < 0 ||
        b.x > this.level.width ||
        b.y > this.level.height;

      // Rocket smoke trail
      if (b.weaponId === 'rocket' && Math.random() < 0.7) {
        this.particles.push({
          x: b.x,
          y: b.y,
          vx: (Math.random() - 0.5) * 24,
          vy: (Math.random() - 0.5) * 24,
          size: 4 + Math.random() * 3,
          color: '#d9d9d9',
          alpha: 0.75,
          life: 0.32,
          maxLife: 0.32
        });
      }

      // Obstacle collisions
      if (!remove) {
        for (let oi = this.obstacles.length - 1; oi >= 0; oi--) {
          const obs = this.obstacles[oi];
          if (!obs.blocksBullets) continue;
          if (b.x >= obs.x && b.x <= obs.x + obs.w && b.y >= obs.y && b.y <= obs.y + obs.h) {
            if (b.explosiveRadius > 0) {
              // Tank shells & rockets deal massive breach damage to fortress walls!
              const wallBlastDmg = b.fromPlayer ? b.damage : Math.max(b.damage, 150);
              this.detonateExplosion(b.x, b.y, b.explosiveRadius, wallBlastDmg, b.fromPlayer, b.damage);
            } else {
              // Concrete fortress walls resist light small-arms bullets so tank shells shine!
              const obsDmg = obs.kind === 'wall' ? Math.max(2, Math.round(b.damage * 0.15)) : b.damage;
              this.damageObstacle(oi, obsDmg);
              this.spawnHitBurst(b.x, b.y, '#ffe394', 4);
            }
            remove = true;
            break;
          }
        }
      }

      // Unit collisions
      if (!remove && b.fromPlayer) {
        for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
          const e = this.enemies[ei];
          if (b.hitIds.has(e.id)) continue;
          if (Math.hypot(b.x - e.x, b.y - e.y) <= e.radius + 5) {
            b.hitIds.add(e.id);
            if (b.explosiveRadius > 0) {
              this.detonateExplosion(b.x, b.y, b.explosiveRadius, b.damage, true);
              remove = true;
              break;
            }
            this.damageEnemy(ei, b.damage);
            if (!b.piercing) {
              remove = true;
              break;
            }
          }
        }
      } else if (!remove && !b.fromPlayer) {
        // Check player
        if (Math.hypot(b.x - this.player.x, b.y - this.player.y) <= this.player.radius + 4) {
          this.damagePlayer(b.damage);
          remove = true;
        } else {
          // Check wingmen & dog
          for (const w of this.wingmen) {
            if (Math.hypot(b.x - w.x, b.y - w.y) <= w.radius + 4) {
              w.hp -= b.damage;
              this.spawnHitBurst(b.x, b.y, '#7cc6ff', 5);
              remove = true;
              break;
            }
          }
          if (!remove) {
            for (const dog of this.dogs) {
              if (Math.hypot(b.x - dog.x, b.y - dog.y) <= dog.radius + 4) {
                dog.hp -= b.damage * 0.75;
                this.spawnHitBurst(b.x, b.y, '#f0b85b', 5);
                remove = true;
                break;
              }
            }
          }
        }
      }

      if (remove) {
        this.bullets.splice(i, 1);
      }
    }
  }

  private updateGrenades(dt: number): void {
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.elapsed += dt;
      g.fuseRemaining -= dt;

      const t = Math.min(1, g.elapsed / g.flightDuration);
      g.x = g.startX + (g.targetX - g.startX) * t;
      g.y = g.startY + (g.targetY - g.startY) * t;
      g.height = Math.sin(t * Math.PI) * 76;

      if (g.fuseRemaining <= 0) {
        this.detonateExplosion(g.x, g.y, g.blastRadius, g.damage, g.fromPlayer);
        this.grenades.splice(i, 1);
      }
    }
  }

  private detonateExplosion(
    x: number,
    y: number,
    radius: number,
    damage: number,
    fromPlayer: boolean,
    unitDamageOverride?: number
  ): void {
    const big = radius >= 86;
    this.explosions.push({
      x,
      y,
      radius,
      elapsed: 0,
      duration: big ? 0.5 : 0.38,
      color: '#ff7b24'
    });
    soundEngine.playExplosion(big);
    this.triggerShake(big ? 11 : 6, big ? 0.32 : 0.2);

    // Debris & smoke particles
    for (let i = 0; i < (big ? 18 : 11); i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 190;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3 + Math.random() * 5,
        color: i % 3 === 0 ? '#3a3a3a' : i % 2 === 0 ? '#ff9d2e' : '#ffe366',
        alpha: 0.95,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        outline: i % 3 === 0
      });
    }

    // Damage enemies
    for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
      const e = this.enemies[ei];
      const d = Math.hypot(e.x - x, e.y - y);
      if (d <= radius + e.radius) {
        const falloff = 1 - Math.max(0, d - e.radius) / (radius * 1.35);
        this.damageEnemy(ei, Math.round(damage * Math.max(0.4, falloff)));
      }
    }

    // Damage destructible obstacles (snapshot list so chain-reacting barrels/vehicles never invalidate indices!)
    const destructibles = this.obstacles.filter((o) => o.destructible);
    for (const obs of destructibles) {
      const oi = this.obstacles.indexOf(obs);
      if (oi === -1) continue;
      const cx = obs.x + obs.w / 2;
      const cy = obs.y + obs.h / 2;
      if (Math.hypot(cx - x, cy - y) <= radius + Math.max(obs.w, obs.h) * 0.5) {
        this.damageObstacle(oi, damage);
      }
    }

    // ALL explosions (barrels, cars, lorries, grenades, rockets, tank shells) damage our team too!
    const friendlyBase = unitDamageOverride ?? damage;
    const friendlyScale = fromPlayer ? 0.5 : 1.0;
    const dp = Math.hypot(this.player.x - x, this.player.y - y);
    if (dp <= radius + this.player.radius) {
      const falloff = Math.max(0.28, 1 - dp / (radius * 1.35));
      this.damagePlayer(Math.round(friendlyBase * friendlyScale * falloff));
    }
    for (const w of this.wingmen) {
      const dw = Math.hypot(w.x - x, w.y - y);
      if (dw <= radius + w.radius) {
        const falloff = Math.max(0.28, 1 - dw / (radius * 1.35));
        w.hp -= Math.round(friendlyBase * friendlyScale * 0.85 * falloff);
      }
    }
    for (const dog of this.dogs) {
      const dd = Math.hypot(dog.x - x, dog.y - y);
      if (dd <= radius + dog.radius) {
        const falloff = Math.max(0.28, 1 - dd / (radius * 1.35));
        dog.hp -= Math.round(friendlyBase * friendlyScale * 0.75 * falloff);
      }
    }
  }

  private damageObstacle(index: number, damage: number): void {
    const obs = this.obstacles[index];
    if (!obs || !obs.destructible) return;
    obs.hp -= damage;
    if (obs.hp <= 0) {
      const cx = obs.x + obs.w / 2;
      const cy = obs.y + obs.h / 2;
      const kind = obs.kind;
      this.obstacles.splice(index, 1);
      if (kind === 'barrel') {
        this.detonateExplosion(cx, cy, 108, 125, true);
      } else if (kind === 'car') {
        this.detonateExplosion(cx, cy, 130, 145, true);
        this.addScore(100, cx, cy - 18, 'VEHICLE BOOM! +100');
      } else if (kind === 'lorry') {
        this.detonateExplosion(cx, cy, 158, 185, true);
        this.addScore(175, cx, cy - 18, 'LORRY BLAST! +175');
      } else {
        this.spawnHitBurst(cx, cy, '#c9a66b', 10);
      }
    }
  }

  private damageEnemy(index: number, damage: number): void {
    const e = this.enemies[index];
    if (!e) return;
    e.hp -= damage;
    e.alerted = true;
    e.hitFlashTimer = 0.08;
    soundEngine.playHit(false);
    this.spawnHitBurst(e.x, e.y, '#ff6a4d', 6);

    if (e.hp <= 0) {
      const pts = ENEMY_SCORES[e.kind];
      this.missionKills += 1;
      this.addScore(pts, e.x, e.y - 16, `+${pts}`);
      if (e.kind === 'boss_tank' || e.kind === 'turret' || e.kind === 'siege_tank') {
        this.explosions.push({
          x: e.x,
          y: e.y,
          radius: e.kind === 'boss_tank' ? 110 : e.kind === 'siege_tank' ? 86 : 62,
          elapsed: 0,
          duration: 0.6,
          color: '#ff6d24'
        });
        soundEngine.playExplosion(true);
        this.triggerShake(e.kind === 'boss_tank' ? 15 : 10, 0.45);
        // Heavy units have a strong chance to drop an ammo chest!
        if (e.kind !== 'boss_tank' && Math.random() < 0.6) {
          this.pickups.push({
            id: this.nextEntityId++,
            kind: 'ammo',
            x: e.x,
            y: e.y,
            bobOffset: Math.random() * 6
          });
        }
      } else {
        this.spawnHitBurst(e.x, e.y, '#e84135', 12);
        // Chance to drop an Ammo Chest on death (plus occasional Medkit)
        const roll = Math.random();
        if (roll < 0.32) {
          this.pickups.push({
            id: this.nextEntityId++,
            kind: 'ammo',
            x: e.x,
            y: e.y,
            bobOffset: Math.random() * 6
          });
        } else if (roll < 0.42) {
          this.pickups.push({
            id: this.nextEntityId++,
            kind: 'medkit',
            x: e.x,
            y: e.y,
            bobOffset: Math.random() * 6
          });
        }
      }
      this.enemies.splice(index, 1);
    }
  }

  private damagePlayer(amount: number): void {
    const p = this.player;
    if (p.invulnTimer > 0 || amount <= 0) return;

    // Timed Blue Shield blocks all incoming damage while active!
    if (p.activePowerup?.kind === 'shield') {
      p.invulnTimer = 0.16;
      this.spawnHitBurst(p.x, p.y, '#52d4ff', 7);
      soundEngine.playHit(false);
      return;
    }

    p.hp = Math.max(0, p.hp - amount);
    this.spawnHitBurst(p.x, p.y, '#ff5247', 7);
    p.invulnTimer = 0.28;
    soundEngine.playHit(true);
    this.triggerShake(5, 0.14);

    if (p.hp <= 0) {
      this.failMission('Your operative was eliminated in action.');
    }
  }

  private failMission(reason: string): void {
    this.failureReason = reason;
    this.campaign.highScore = saveSessionHighScore(this.campaign.score);
    this.input.resetAll();
    this.setScreen('gameover');
  }

  private updatePickups(): void {
    const p = this.player;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const item = this.pickups[i];
      if (Math.hypot(p.x - item.x, p.y - item.y) <= p.radius + 20) {
        this.collectPickup(item);
        this.pickups.splice(i, 1);
      }
    }
  }

  private collectPickup(item: Pickup): void {
    const p = this.player;
    this.missionPickups += 1;
    const pts = PICKUP_SCORES[item.kind];
    let special = false;
    let label = `+${pts}`;

    switch (item.kind) {
      case 'ammo': {
        const nonPistolOwned = p.ownedWeapons.filter((w) => w !== 'pistol');
        if (p.activeWeapon !== 'pistol') {
          const wCfg = WEAPONS[p.activeWeapon];
          const maxCap = Math.round(wCfg.baseMaxAmmo * p.maxAmmoMultiplier);
          const added = Math.round(wCfg.ammoPerPickup * (1 + this.campaign.upgrades.ammo_rig * 0.2));
          p.weaponAmmo[p.activeWeapon] = Math.min(maxCap, p.weaponAmmo[p.activeWeapon] + added);
          label = `+${wCfg.shortName} AMMO (+${pts})`;
        } else if (nonPistolOwned.length > 0) {
          for (const wId of nonPistolOwned) {
            const wCfg = WEAPONS[wId];
            const maxCap = Math.round(wCfg.baseMaxAmmo * p.maxAmmoMultiplier);
            const added = Math.round(wCfg.ammoPerPickup * 0.75 * (1 + this.campaign.upgrades.ammo_rig * 0.2));
            p.weaponAmmo[wId] = Math.min(maxCap, p.weaponAmmo[wId] + added);
          }
          label = `+ALL AMMO (+${pts})`;
        } else {
          // If player only has Pistol so far, stock SMG reserve ready for pickup
          p.weaponAmmo.smg = Math.min(
            Math.round(WEAPONS.smg.baseMaxAmmo * p.maxAmmoMultiplier),
            p.weaponAmmo.smg + WEAPONS.smg.ammoPerPickup
          );
          label = `+AMMO RESERVE (+${pts})`;
        }
        break;
      }
      case 'grenade':
        p.grenades = Math.min(p.maxGrenades, p.grenades + 2);
        label = `+2 GRENADES (+${pts})`;
        break;
      case 'medkit':
        if (this.campaign.soldierClass === 'medic') {
          p.hp = p.maxHp;
          special = true;
          label = `FULL HEALTH! (+${pts})`;
        } else {
          p.hp = Math.min(p.maxHp, p.hp + 48);
          label = `+HEALTH (+${pts})`;
        }
        break;
      case 'shield':
        p.activePowerup = {
          kind: 'shield',
          remaining: POWERUP_DURATIONS.shield,
          duration: POWERUP_DURATIONS.shield
        };
        special = true;
        label = `SHIELD ACTIVE! (+${pts})`;
        break;
      case 'max_health':
        p.maxHp += 25;
        p.hp = Math.min(p.maxHp, p.hp + 35);
        special = true;
        label = `MAX HP +25! (+${pts})`;
        break;
      case 'auto_aim':
        p.activePowerup = {
          kind: 'auto_aim',
          remaining: POWERUP_DURATIONS.auto_aim,
          duration: POWERUP_DURATIONS.auto_aim
        };
        special = true;
        label = `AUTO-AIM! (+${pts})`;
        break;
      case 'auto_shoot':
        p.activePowerup = {
          kind: 'auto_shoot',
          remaining: POWERUP_DURATIONS.auto_shoot,
          duration: POWERUP_DURATIONS.auto_shoot
        };
        special = true;
        label = `AUTO-FIRE FREE AMMO! (+${pts})`;
        break;
      case 'wingman':
        this.spawnWingman();
        special = true;
        label = `ALLY JOINED! (+${pts})`;
        break;
      case 'dog':
        this.spawnDog();
        special = true;
        label = `K9 WAR DOG! (+${pts})`;
        break;
      case 'weapon_smg':
      case 'weapon_assault':
      case 'weapon_sniper':
      case 'weapon_rocket': {
        const wId = item.kind.replace('weapon_', '') as WeaponId;
        const wCfg = WEAPONS[wId];
        const maxCap = Math.round(wCfg.baseMaxAmmo * p.maxAmmoMultiplier);
        const give = Math.round(wCfg.ammoPerPickup * 1.35);
        if (!p.ownedWeapons.includes(wId)) {
          p.ownedWeapons.push(wId);
        }
        p.weaponAmmo[wId] = Math.min(maxCap, p.weaponAmmo[wId] + give);
        p.activeWeapon = wId;
        special = true;
        label = `${wCfg.name.toUpperCase()}! (+${pts})`;
        break;
      }
    }

    soundEngine.playPickup(special);
    this.addScore(pts, item.x, item.y - 16, label);
    this.spawnHitBurst(item.x, item.y, '#ffe678', 8);
  }

  private updateBossSupplyDrops(dt: number): void {
    if (this.level.objectiveType !== 'defeat_boss') return;
    const bossAlive = this.enemies.some((e) => e.kind === 'boss_tank');
    if (!bossAlive) return;

    this.bossSupplyTimer -= dt;
    if (this.bossSupplyTimer <= 0) {
      this.bossSupplyTimer = 17;
      const lowHp = this.player.hp < this.player.maxHp * 0.55;
      const kind: PickupKind = lowHp ? 'medkit' : Math.random() < 0.6 ? 'ammo' : 'grenade';
      const dropX = 680 + Math.random() * 600;
      const dropY = 390 + Math.random() * 140;
      this.pickups.push({
        id: this.nextEntityId++,
        kind,
        x: dropX,
        y: dropY,
        bobOffset: 0
      });
      this.addFloatingText(dropX, dropY - 24, 'AIR DROP!', '#ffe169');
    }
  }

  private updateEffects(dt: number): void {
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      this.explosions[i].elapsed += dt;
      if (this.explosions[i].elapsed >= this.explosions[i].duration) {
        this.explosions.splice(i, 1);
      }
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.92;
      pt.vy *= 0.92;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 28 * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  private updateCamera(dt: number): void {
    const leadX = this.player.x + this.player.facingX * 42;
    const leadY = this.player.y + this.player.facingY * 42;
    const lerp = 1 - Math.exp(-7.5 * dt);
    this.cameraX += (leadX - this.cameraX) * lerp;
    this.cameraY += (leadY - this.cameraY) * lerp;

    const halfW = this.viewW / (2 * this.cameraZoom);
    const halfH = this.viewH / (2 * this.cameraZoom);
    if (this.level.width > halfW * 2) {
      this.cameraX = Math.max(halfW, Math.min(this.level.width - halfW, this.cameraX));
    } else {
      this.cameraX = this.level.width / 2;
    }
    if (this.level.height > halfH * 2) {
      this.cameraY = Math.max(halfH, Math.min(this.level.height - halfH, this.cameraY));
    } else {
      this.cameraY = this.level.height / 2;
    }
  }

  private updateWaveDefense(dt: number): void {
    if (this.level.objectiveType !== 'defend_waves') return;
    if (this.enemies.length > 0) return;
    if (this.currentWave >= this.totalWaves) return;

    if (this.waveIntermissionTimer <= 0) {
      // Wave cleared! Brief breather + supply drop before next escalating wave
      this.waveIntermissionTimer = 2.6;
      const nextWave = this.currentWave + 1;
      this.waveBannerText =
        nextWave === this.totalWaves
          ? `FINAL WAVE ${nextWave}/${this.totalWaves} — SIEGE TANKS INCOMING!`
          : `WAVE ${nextWave}/${this.totalWaves} — STRONGER ASSAULT INCOMING!`;
      this.waveBannerTimer = 2.9;
      soundEngine.playPickup(true);

      // Resupply drop on the hilltop between waves
      const hc = this.level.hillCenter ?? { x: this.level.width / 2, y: this.level.height / 2 };
      this.pickups.push(
        { id: this.nextEntityId++, kind: 'ammo', x: hc.x - 55, y: hc.y, bobOffset: 0 },
        { id: this.nextEntityId++, kind: 'medkit', x: hc.x + 55, y: hc.y, bobOffset: 1.5 },
        { id: this.nextEntityId++, kind: 'grenade', x: hc.x, y: hc.y - 55, bobOffset: 3 }
      );
      this.addFloatingText(hc.x, hc.y - 30, 'WAVE CLEARED! RESUPPLY DROPPED', '#7dffaa');
      return;
    }

    this.waveIntermissionTimer -= dt;
    if (this.waveIntermissionTimer <= 0) {
      this.currentWave += 1;
      this.spawnDefenseWave(this.currentWave);
    }
  }

  private spawnDefenseWave(wave: number): void {
    // 4 perimeter staging lanes (North, South, West, East)
    const lanes = [
      { x: 1000, y: 150, spreadX: 110, spreadY: 35 }, // North
      { x: 1000, y: 1610, spreadX: 110, spreadY: 35 }, // South
      { x: 155, y: 880, spreadX: 35, spreadY: 110 }, // West
      { x: 1845, y: 880, spreadX: 35, spreadY: 110 } // East
    ];

    const rifleCount = wave === 2 ? 9 : wave === 3 ? 10 : 8;
    const grenCount = wave === 2 ? 4 : wave === 3 ? 5 : 4;
    const tankCount = wave >= this.totalWaves ? 3 : 0;
    const hpScale = 1 + (wave - 1) * 0.22;
    const speedScale = 1 + (wave - 1) * 0.08;

    const spawnScaled = (kind: Enemy['kind'], laneIdx: number, jitter: number) => {
      const lane = lanes[laneIdx % lanes.length];
      const ox = (Math.sin(jitter * 2.1) * 0.85) * lane.spreadX;
      const oy = (Math.cos(jitter * 1.7) * 0.85) * lane.spreadY;
      const e = this.createEnemy(kind, lane.x + ox, lane.y + oy);
      e.alerted = true;
      if (kind !== 'siege_tank') {
        e.hp = Math.round(e.hp * hpScale);
        e.maxHp = e.hp;
        e.speed = Math.round(e.speed * speedScale);
      }
      this.enemies.push(e);
      this.missionTotalEnemies += 1;
    };

    for (let i = 0; i < rifleCount; i++) {
      spawnScaled('rifleman', i, i + wave * 13);
    }
    for (let i = 0; i < grenCount; i++) {
      spawnScaled('grenadier', i, i + wave * 29);
    }
    for (let i = 0; i < tankCount; i++) {
      // Final wave: 3 Armored Siege Tanks rolling in from North, West & East!
      const laneIdx = i === 0 ? 0 : i === 1 ? 2 : 3;
      spawnScaled('siege_tank', laneIdx, i * 5);
    }
  }

  private checkMissionStatus(): void {
    // Flag capture check on Defend the Flag: if ANY enemy reaches the flag, mission is lost!
    const flag = this.level.flagPosition;
    if (flag && !this.victorySequence) {
      for (const e of this.enemies) {
        if (Math.hypot(e.x - flag.x, e.y - flag.y) <= e.radius + 22) {
          soundEngine.playExplosion(false);
          this.failMission('An enemy reached and captured the flag!');
          return;
        }
      }
    }

    let won = false;
    if (this.level.objectiveType === 'eliminate_all') {
      won = this.enemies.length === 0;
    } else if (this.level.objectiveType === 'rescue_hostage') {
      won = Boolean(this.hostage?.extracted);
    } else if (this.level.objectiveType === 'defeat_boss') {
      won = !this.enemies.some((e) => e.kind === 'boss_tank');
    } else if (this.level.objectiveType === 'defend_waves') {
      won = this.currentWave >= this.totalWaves && this.enemies.length === 0;
    }

    if (won && !this.victorySequence) {
      this.startVictorySequence();
    }
  }

  private startVictorySequence(): void {
    soundEngine.playVictory();
    this.input.resetAll();
    this.bullets = [];
    this.grenades = [];
    this.deploySplashTimer = 0;

    // Pick landing zone: Extraction Pad if present, otherwise a nearby spot beside the player
    let lzX = this.extractionZone ? this.extractionZone.x : this.player.x + 76;
    let lzY = this.extractionZone ? this.extractionZone.y : this.player.y - 54;
    lzX = Math.max(150, Math.min(this.level.width - 150, lzX));
    lzY = Math.max(150, Math.min(this.level.height - 150, lzY));

    const startX = lzX + 560;
    const startY = lzY - 440;
    const exitX = lzX - 660;
    const exitY = lzY - 580;

    this.victorySequence = {
      phase: 'emblem',
      phaseTimer: 0,
      totalElapsed: 0,
      x: startX,
      y: startY,
      startX,
      startY,
      lzX,
      lzY,
      exitX,
      exitY,
      angle: Math.atan2(lzY - startY, lzX - startX),
      rotorAngle: 0,
      altitude: 1,
      playerBoarded: false,
      boardedWingmanIds: new Set<number>(),
      boardedDogIds: new Set<number>(),
      hostageBoarded: false
    };
  }

  private updateVictorySequence(dt: number): void {
    const v = this.victorySequence;
    if (!v) return;

    v.phaseTimer += dt;
    v.totalElapsed += dt;
    v.rotorAngle += dt * (v.phase === 'boarding' ? 19 : 28);

    // Helicopter rotor sound & downwash dust once chopper is inbound
    if (v.phase !== 'emblem') {
      this.chopperPulseTimer -= dt;
      if (this.chopperPulseTimer <= 0) {
        this.chopperPulseTimer = v.phase === 'boarding' ? 0.16 : 0.125;
        soundEngine.playChopperPulse();
      }
      if (v.altitude < 0.55 && Math.random() < 0.65) {
        const a = Math.random() * Math.PI * 2;
        const spd = 75 + Math.random() * 90;
        this.particles.push({
          x: v.x + Math.cos(a) * 18,
          y: v.y + Math.sin(a) * 18,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          size: 4 + Math.random() * 4,
          color: this.level.biome === 'desert' ? '#e5c27a' : '#d2ddd5',
          alpha: 0.45,
          life: 0.45,
          maxLife: 0.45
        });
      }
    }

    if (v.phase === 'emblem') {
      // Hold Special Forces Emblem + "MISSION SUCCESS" cleanly for ~2.5s
      this.lerpCameraTo(this.player.x, this.player.y, dt, 4.5);
      if (v.phaseTimer >= 2.5) {
        v.phase = 'chopper_in';
        v.phaseTimer = 0;
        this.addFloatingText(v.lzX, v.lzY - 36, 'EXTRACTION INBOUND!', '#7dffaa');
      }
      return;
    }

    if (v.phase === 'chopper_in') {
      const dur = 1.9;
      const t = Math.min(1, v.phaseTimer / dur);
      const ease = 1 - (1 - t) ** 3;
      v.x = v.startX + (v.lzX - v.startX) * ease;
      v.y = v.startY + (v.lzY - v.startY) * ease;
      v.altitude = 1 - ease;
      v.angle = Math.atan2(v.lzY - v.startY, v.lzX - v.startX);

      // Frame the LZ and player nicely
      this.lerpCameraTo((this.player.x + v.lzX) * 0.5, (this.player.y + v.lzY) * 0.5, dt, 4.2);

      if (t >= 1) {
        v.phase = 'boarding';
        v.phaseTimer = 0;
        v.altitude = 0;
      }
      return;
    }

    if (v.phase === 'boarding') {
      this.lerpCameraTo(v.lzX, v.lzY, dt, 4.5);
      const boardSpeed = 245;

      // Move player straight to chopper door
      if (!v.playerBoarded) {
        if (this.moveUnitTowardPoint(this.player, v.lzX, v.lzY, boardSpeed * dt)) {
          v.playerBoarded = true;
          soundEngine.playPickup(false);
          this.spawnHitBurst(v.lzX, v.lzY, '#7dffaa', 7);
        }
        this.player.walkPhase += dt * 1.4;
      }

      // Surviving wingmen run aboard
      for (const w of this.wingmen) {
        if (v.boardedWingmanIds.has(w.id)) continue;
        if (this.moveUnitTowardPoint(w, v.lzX, v.lzY, boardSpeed * 1.05 * dt)) {
          v.boardedWingmanIds.add(w.id);
          soundEngine.playPickup(false);
          this.spawnHitBurst(v.lzX, v.lzY, '#56b4ff', 6);
        }
        w.walkPhase += dt * 1.4;
      }

      // Surviving K9 War Dog sprints aboard!
      for (const d of this.dogs) {
        if (v.boardedDogIds.has(d.id)) continue;
        if (this.moveUnitTowardPoint(d, v.lzX, v.lzY, boardSpeed * 1.25 * dt)) {
          v.boardedDogIds.add(d.id);
          soundEngine.playDogBark();
          this.spawnHitBurst(v.lzX, v.lzY, '#ffad42', 6);
        }
        d.walkPhase += dt * 1.8;
      }

      // Freed hostage boards too (Level 2)
      if (this.hostage && this.hostage.freed && !v.hostageBoarded) {
        const dx = v.lzX - this.hostage.x;
        const dy = v.lzY - this.hostage.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= 22) {
          v.hostageBoarded = true;
        } else {
          this.hostage.x += (dx / dist) * boardSpeed * dt;
          this.hostage.y += (dy / dist) * boardSpeed * dt;
          this.hostage.walkPhase += dt * 1.4;
        }
      }

      const allWingmenAboard = this.wingmen.every((w) => v.boardedWingmanIds.has(w.id));
      const allDogsAboard = this.dogs.every((d) => v.boardedDogIds.has(d.id));
      const hostageOk = !this.hostage || !this.hostage.freed || v.hostageBoarded;
      const everyoneAboard = v.playerBoarded && allWingmenAboard && allDogsAboard && hostageOk;

      if ((everyoneAboard && v.phaseTimer >= 0.45) || v.phaseTimer >= 2.3) {
        v.playerBoarded = true;
        this.wingmen.forEach((w) => v.boardedWingmanIds.add(w.id));
        this.dogs.forEach((d) => v.boardedDogIds.add(d.id));
        v.hostageBoarded = true;
        v.phase = 'fly_out';
        v.phaseTimer = 0;
        this.addFloatingText(v.lzX, v.lzY - 40, 'ALL ABOARD — LIFTOFF!', '#ffd447');
      }
      return;
    }

    if (v.phase === 'fly_out') {
      const dur = 2.0;
      const t = Math.min(1, v.phaseTimer / dur);
      const ease = t * t * (2.2 - 1.2 * t);
      const targetAngle = Math.atan2(v.exitY - v.lzY, v.exitX - v.lzX);
      let diff = targetAngle - v.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      v.angle += diff * Math.min(1, dt * 4.5);

      v.x = v.lzX + (v.exitX - v.lzX) * ease;
      v.y = v.lzY + (v.exitY - v.lzY) * ease;
      v.altitude = Math.min(1.35, t * 1.35);

      // Gentle camera follow on liftoff before handing off to debrief
      this.lerpCameraTo(v.lzX + (v.x - v.lzX) * 0.35, v.lzY + (v.y - v.lzY) * 0.35, dt, 3.0);

      if (t >= 1) {
        this.victorySequence = null;
        this.completeMission();
      }
    }
  }

  private moveUnitTowardPoint(
    unit: { x: number; y: number; facingX: number; facingY: number },
    tx: number,
    ty: number,
    step: number
  ): boolean {
    const dx = tx - unit.x;
    const dy = ty - unit.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= Math.max(18, step)) {
      unit.x = tx;
      unit.y = ty;
      return true;
    }
    unit.facingX = dx / dist;
    unit.facingY = dy / dist;
    unit.x += unit.facingX * step;
    unit.y += unit.facingY * step;
    return false;
  }

  private lerpCameraTo(tx: number, ty: number, dt: number, speed: number): void {
    const lerp = 1 - Math.exp(-speed * dt);
    this.cameraX += (tx - this.cameraX) * lerp;
    this.cameraY += (ty - this.cameraY) * lerp;
    const halfW = this.viewW / (2 * this.cameraZoom);
    const halfH = this.viewH / (2 * this.cameraZoom);
    if (this.level.width > halfW * 2) {
      this.cameraX = Math.max(halfW, Math.min(this.level.width - halfW, this.cameraX));
    }
    if (this.level.height > halfH * 2) {
      this.cameraY = Math.max(halfH, Math.min(this.level.height - halfH, this.cameraY));
    }
  }

  private completeMission(): void {
    soundEngine.playVictory();
    this.input.resetAll();

    // Mark mission completed for replay/unlock tracking
    if (!this.campaign.completedLevels.includes(this.level.index)) {
      this.campaign.completedLevels.push(this.level.index);
    }

    // Persist full weapon arsenal & ammo into campaign state
    this.campaign.ownedWeapons = [...this.player.ownedWeapons];
    this.campaign.activeWeapon = this.player.activeWeapon;
    this.campaign.weaponAmmo = { ...this.player.weaponAmmo };

    const hpPct = Math.round((this.player.hp / this.player.maxHp) * 100);
    const killRatio = this.missionTotalEnemies > 0 ? this.missionKills / this.missionTotalEnemies : 1;
    const missionBonus = 1000 * (this.level.index + 1) + Math.round(hpPct * 5);
    this.addScore(missionBonus);

    // Commendations (Medals)
    const breakdown: string[] = ['Mission Completed (+3 Medals)'];
    let medals = 3;
    if (killRatio >= 0.8) {
      medals += 1;
      breakdown.push('Sector Sweep — 80%+ Enemies Cleared (+1 Medal)');
    }
    if (hpPct >= 60) {
      medals += 1;
      breakdown.push('Iron Will — 60%+ Health Remaining (+1 Medal)');
    }
    if (this.missionTime < 120) {
      medals += 1;
      breakdown.push('Blitz Speed — Under 2 Minutes (+1 Medal)');
    }

    this.campaign.medals += medals;
    this.campaign.totalMedalsEarned += medals;

    this.lastMissionStats = {
      levelIndex: this.level.index,
      levelName: this.level.name,
      victory: true,
      enemiesKilled: this.missionKills,
      totalEnemies: this.missionTotalEnemies,
      pickupsCollected: this.missionPickups,
      elapsedSeconds: Math.round(this.missionTime),
      hpPercentRemaining: hpPct,
      scoreEarned: this.campaign.score - this.missionScoreStart,
      missionBonus,
      medalsEarned: medals,
      medalBreakdown: breakdown
    };

    this.setScreen('debrief');
  }

  private moveEntityWithCollision(
    ent: { x: number; y: number; radius: number },
    dx: number,
    dy: number
  ): void {
    // Separate X and Y axes for buttery-smooth wall sliding
    const nextX = Math.max(ent.radius + 6, Math.min(this.level.width - ent.radius - 6, ent.x + dx));
    if (!this.collidesWorld(nextX, ent.y, ent.radius)) {
      ent.x = nextX;
    }
    const nextY = Math.max(ent.radius + 6, Math.min(this.level.height - ent.radius - 6, ent.y + dy));
    if (!this.collidesWorld(ent.x, nextY, ent.radius)) {
      ent.y = nextY;
    }
  }

  private collidesWorld(x: number, y: number, radius: number): boolean {
    let onBridge = false;
    for (const obs of this.obstacles) {
      if (obs.kind === 'bridge') {
        if (x >= obs.x - 4 && x <= obs.x + obs.w + 4 && y >= obs.y - 4 && y <= obs.y + obs.h + 4) {
          onBridge = true;
          break;
        }
      }
    }

    for (const obs of this.obstacles) {
      if (!obs.blocksMovement) continue;
      if (obs.kind === 'water' && onBridge) continue;
      const closestX = Math.max(obs.x, Math.min(x, obs.x + obs.w));
      const closestY = Math.max(obs.y, Math.min(y, obs.y + obs.h));
      const distSq = (x - closestX) ** 2 + (y - closestY) ** 2;
      if (distSq < radius * radius) {
        return true;
      }
    }
    return false;
  }

  private hasLineOfSight(x1: number, y1: number, x2: number, y2: number): boolean {
    const steps = Math.max(6, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 28));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = x1 + (x2 - x1) * t;
      const py = y1 + (y2 - y1) * t;
      for (const obs of this.obstacles) {
        if (!obs.blocksBullets) continue;
        if (px >= obs.x && px <= obs.x + obs.w && py >= obs.y && py <= obs.y + obs.h) {
          return false;
        }
      }
    }
    return true;
  }

  private findNearestVisibleEnemy(x: number, y: number, maxDist: number): Enemy | null {
    let best: Enemy | null = null;
    let bestDist = maxDist;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < bestDist && this.hasLineOfSight(x, y, e.x, e.y)) {
        best = e;
        bestDist = d;
      }
    }
    return best;
  }

  private spawnHitBurst(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 120;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2.5 + Math.random() * 3,
        color,
        alpha: 0.95,
        life: 0.22 + Math.random() * 0.22,
        maxLife: 0.44
      });
    }
  }

  private getObjectiveBanner(): string {
    if (this.level.objectiveType === 'eliminate_all') {
      return `HOSTILES LEFT: ${this.enemies.length}`;
    }
    if (this.level.objectiveType === 'rescue_hostage') {
      if (!this.hostage?.freed) return 'OBJ: FREE HOSTAGE (★)';
      return 'OBJ: ESCORT TO EVAC (★)';
    }
    if (this.level.objectiveType === 'defend_waves') {
      return `WAVE ${this.currentWave}/${this.totalWaves} • HOSTILES: ${this.enemies.length}`;
    }
    const boss = this.enemies.find((e) => e.kind === 'boss_tank');
    return boss ? 'OBJ: DESTROY TANK BOSS' : 'BOSS DESTROYED!';
  }

  private render(): void {
    const shakeX = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeIntensity * 2 : 0;
    const shakeY = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeIntensity * 2 : 0;

    const state: RenderState = {
      time: this.elapsedTime,
      level: this.level,
      obstacles: this.obstacles,
      pickups: this.pickups,
      player: this.player,
      soldierClass: this.campaign.soldierClass,
      wingmen: this.wingmen,
      dogs: this.dogs,
      enemies: this.enemies,
      hostage: this.hostage,
      extractionZone: this.extractionZone,
      bullets: this.bullets,
      grenades: this.grenades,
      explosions: this.explosions,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      cameraX: this.cameraX,
      cameraY: this.cameraY,
      cameraZoom: this.cameraZoom,
      shakeX,
      shakeY,
      score: this.campaign.score,
      highScore: this.campaign.highScore,
      medals: this.campaign.medals,
      objectiveBanner: this.getObjectiveBanner(),
      isFullscreen: this.isFullscreenActive(),
      isMuted: this.settings.muted,
      cookState: this.input.getGrenadeCookState(),
      input: this.input,
      enemiesRemaining: this.enemies.length,
      totalEnemies: this.missionTotalEnemies,
      deploySplashTimer: this.deploySplashTimer,
      victorySequence: this.victorySequence,
      waveBannerText: this.waveBannerText,
      waveBannerTimer: this.waveBannerTimer,
      isCustomizingControls: this.screen === 'customize_controls'
    };

    renderGame(this.ctx, this.viewW, this.viewH, state);
  }
}
