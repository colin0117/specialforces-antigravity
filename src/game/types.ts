export type SoldierClassId = 'grunt' | 'commando' | 'medic';

export type WeaponId = 'pistol' | 'smg' | 'assault' | 'sniper' | 'rocket';

export type BiomeId = 'jungle' | 'desert' | 'city' | 'hill';

export type ObjectiveType = 'eliminate_all' | 'rescue_hostage' | 'defeat_boss' | 'defend_waves';

export type PickupKind =
  | 'ammo'
  | 'grenade'
  | 'medkit'
  | 'shield'
  | 'max_health'
  | 'auto_aim'
  | 'auto_shoot'
  | 'wingman'
  | 'dog'
  | 'weapon_smg'
  | 'weapon_assault'
  | 'weapon_sniper'
  | 'weapon_rocket';

export type UpgradeId =
  | 'vitality'
  | 'ammo_rig'
  | 'field_regen'
  | 'squad_backup'
  | 'bandolier'
  | 'boots';

export type EnemyKind = 'rifleman' | 'grenadier' | 'turret' | 'siege_tank' | 'boss_tank';

export type ObstacleKind =
  | 'sandbag'
  | 'wall'
  | 'tree'
  | 'rock'
  | 'building'
  | 'crate'
  | 'barrel'
  | 'car'
  | 'lorry'
  | 'water'
  | 'bridge'
  | 'trench'
  | 'rubble';

export interface Vec2 {
  x: number;
  y: number;
}

export type ControlId = 'joy' | 'aim' | 'grenade' | 'weapon';

export type CustomControlPositions = Partial<Record<ControlId, Vec2>>;

export interface SoldierClassConfig {
  id: SoldierClassId;
  name: string;
  tagline: string;
  color: string;
  accentColor: string;
  speed: number;
  maxHp: number;
  ammoMultiplier: number;
  maxGrenades: number;
  startWeapon: WeaponId;
  startAmmo: number;
  baseRegenPerSec: number;
}

export interface WeaponConfig {
  id: WeaponId;
  name: string;
  shortName: string;
  fireInterval: number;
  damage: number;
  bulletSpeed: number;
  range: number;
  spreadRad: number;
  piercing: boolean;
  explosiveRadius: number;
  ammoPerPickup: number;
  baseMaxAmmo: number;
  color: string;
  infinite?: boolean;
}

export interface UpgradeConfig {
  id: UpgradeId;
  name: string;
  description: string;
  cost: number;
  maxRank: number;
  icon: string;
}

export interface Obstacle {
  id: number;
  kind: ObstacleKind;
  x: number;
  y: number;
  w: number;
  h: number;
  blocksMovement: boolean;
  blocksBullets: boolean;
  destructible: boolean;
  hp: number;
  maxHp: number;
}

export interface RoadSegment {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Pickup {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  bobOffset: number;
}

export type ActivePowerupKind = 'shield' | 'auto_aim' | 'auto_shoot';

export interface ActivePowerup {
  kind: ActivePowerupKind;
  remaining: number;
  duration: number;
}

export interface Player {
  x: number;
  y: number;
  radius: number;
  facingX: number;
  facingY: number;
  hp: number;
  maxHp: number;
  speed: number;
  regenPerSec: number;
  ownedWeapons: WeaponId[];
  activeWeapon: WeaponId;
  weaponAmmo: Record<WeaponId, number>;
  maxAmmoMultiplier: number;
  grenades: number;
  maxGrenades: number;
  fireCooldown: number;
  activePowerup: ActivePowerup | null;
  invulnTimer: number;
  walkPhase: number;
  muzzleFlashTimer: number;
  lockedTargetId: number | null;
}

export interface Wingman {
  id: number;
  x: number;
  y: number;
  radius: number;
  facingX: number;
  facingY: number;
  hp: number;
  maxHp: number;
  fireCooldown: number;
  walkPhase: number;
  muzzleFlashTimer: number;
  slotIndex: number;
  guardX?: number;
  guardY?: number;
}

export interface DogAlly {
  id: number;
  x: number;
  y: number;
  radius: number;
  facingX: number;
  facingY: number;
  hp: number;
  maxHp: number;
  attackCooldown: number;
  biteAnimTimer: number;
  walkPhase: number;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  radius: number;
  facingX: number;
  facingY: number;
  turretAngle: number;
  hp: number;
  maxHp: number;
  speed: number;
  fireCooldown: number;
  burstRemaining: number;
  burstTimer: number;
  specialCooldown: number;
  patrolOriginX: number;
  patrolOriginY: number;
  patrolAngle: number;
  alerted: boolean;
  walkPhase: number;
  hitFlashTimer: number;
  muzzleFlashTimer: number;
}

export interface Hostage {
  x: number;
  y: number;
  radius: number;
  freed: boolean;
  extracted: boolean;
  walkPhase: number;
}

export interface ExtractionZone {
  x: number;
  y: number;
  radius: number;
}

export type VictoryPhase = 'emblem' | 'chopper_in' | 'boarding' | 'fly_out';

export interface VictorySequence {
  phase: VictoryPhase;
  phaseTimer: number;
  totalElapsed: number;
  x: number;
  y: number;
  startX: number;
  startY: number;
  lzX: number;
  lzY: number;
  exitX: number;
  exitY: number;
  angle: number;
  rotorAngle: number;
  altitude: number;
  playerBoarded: boolean;
  boardedWingmanIds: Set<number>;
  boardedDogIds: Set<number>;
  hostageBoarded: boolean;
}

export interface Bullet {
  id: number;
  fromPlayer: boolean;
  weaponId: WeaponId | 'enemy';
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  traveled: number;
  maxRange: number;
  piercing: boolean;
  explosiveRadius: number;
  hitIds: Set<number>;
  color: string;
}

export interface Grenade {
  id: number;
  fromPlayer: boolean;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  x: number;
  y: number;
  height: number;
  elapsed: number;
  flightDuration: number;
  fuseRemaining: number;
  blastRadius: number;
  damage: number;
}

export interface Explosion {
  x: number;
  y: number;
  radius: number;
  elapsed: number;
  duration: number;
  color: string;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  outline?: boolean;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface LevelSpawnEnemy {
  kind: EnemyKind;
  x: number;
  y: number;
}

export interface LevelSpawnPickup {
  kind: PickupKind;
  x: number;
  y: number;
}

export interface LevelDefinition {
  index: number;
  name: string;
  subtitle: string;
  biome: BiomeId;
  objectiveType: ObjectiveType;
  objectiveHeadline: string;
  objectiveText: string;
  width: number;
  height: number;
  playerStart: Vec2;
  roads: RoadSegment[];
  obstacles: Omit<Obstacle, 'id'>[];
  enemies: LevelSpawnEnemy[];
  pickups: LevelSpawnPickup[];
  hostageStart?: Vec2;
  extractionZone?: ExtractionZone;
  hillCenter?: Vec2;
  hillRadius?: number;
  flagPosition?: Vec2;
  startingAllies?: Vec2[];
  totalWaves?: number;
}

export interface CampaignState {
  soldierClass: SoldierClassId;
  currentLevelIndex: number;
  completedLevels: number[];
  score: number;
  highScore: number;
  medals: number;
  totalMedalsEarned: number;
  upgrades: Record<UpgradeId, number>;
  ownedWeapons: WeaponId[];
  activeWeapon: WeaponId;
  weaponAmmo: Record<WeaponId, number>;
}

export interface MissionStats {
  levelIndex: number;
  levelName: string;
  victory: boolean;
  enemiesKilled: number;
  totalEnemies: number;
  pickupsCollected: number;
  elapsedSeconds: number;
  hpPercentRemaining: number;
  scoreEarned: number;
  missionBonus: number;
  medalsEarned: number;
  medalBreakdown: string[];
}

export interface GameSettings {
  muted: boolean;
  swapControls: boolean;
  showTouchControls: boolean;
}

export type ScreenMode =
  | 'title'
  | 'mission_select'
  | 'briefing'
  | 'playing'
  | 'paused'
  | 'customize_controls'
  | 'debrief'
  | 'barracks'
  | 'gameover'
  | 'campaign_victory';
