import {
  ActivePowerupKind,
  PickupKind,
  SoldierClassConfig,
  SoldierClassId,
  UpgradeConfig,
  UpgradeId,
  WeaponConfig,
  WeaponId
} from './types';

export const SOLDIER_CLASSES: Record<SoldierClassId, SoldierClassConfig> = {
  grunt: {
    id: 'grunt',
    name: 'Grunt',
    tagline: 'Heavy armor, huge ammo & grenade load, slower stride. Starts with Assault Rifle.',
    color: '#4e6f3d',
    accentColor: '#e0a938',
    speed: 148,
    maxHp: 135,
    ammoMultiplier: 1.5,
    maxGrenades: 5,
    startWeapon: 'assault',
    startAmmo: 85,
    baseRegenPerSec: 0
  },
  commando: {
    id: 'commando',
    name: 'Commando',
    tagline: 'Balanced speed, firepower & stamina. Classic frontline specialist with SMG.',
    color: '#3f7d44',
    accentColor: '#d93829',
    speed: 185,
    maxHp: 105,
    ammoMultiplier: 1.0,
    maxGrenades: 3,
    startWeapon: 'smg',
    startAmmo: 90,
    baseRegenPerSec: 0
  },
  medic: {
    id: 'medic',
    name: 'Medic',
    tagline: 'Fast & agile with passive auto-heal. Half health, but every Medkit restores 100% full health.',
    color: '#397b7a',
    accentColor: '#f4f7f5',
    speed: 220,
    maxHp: 55,
    ammoMultiplier: 0.78,
    maxGrenades: 2,
    startWeapon: 'pistol',
    startAmmo: 0,
    baseRegenPerSec: 3.5
  }
};

export const WEAPONS: Record<WeaponId, WeaponConfig> = {
  pistol: {
    id: 'pistol',
    name: 'Service Pistol',
    shortName: 'PISTOL',
    fireInterval: 0.4,
    damage: 20,
    bulletSpeed: 540,
    range: 260,
    spreadRad: 0.03,
    piercing: false,
    explosiveRadius: 0,
    ammoPerPickup: 0,
    baseMaxAmmo: 0,
    color: '#ffe37b',
    infinite: true
  },
  smg: {
    id: 'smg',
    name: 'Tactical SMG',
    shortName: 'SMG',
    fireInterval: 0.11,
    damage: 15,
    bulletSpeed: 620,
    range: 390,
    spreadRad: 0.09,
    piercing: false,
    explosiveRadius: 0,
    ammoPerPickup: 55,
    baseMaxAmmo: 150,
    color: '#ffd147'
  },
  assault: {
    id: 'assault',
    name: 'Assault Rifle',
    shortName: 'RIFLE',
    fireInterval: 0.18,
    damage: 26,
    bulletSpeed: 740,
    range: 580,
    spreadRad: 0.035,
    piercing: false,
    explosiveRadius: 0,
    ammoPerPickup: 40,
    baseMaxAmmo: 120,
    color: '#ff9f2e'
  },
  sniper: {
    id: 'sniper',
    name: 'Sniper Rifle',
    shortName: 'SNIPER',
    fireInterval: 0.65,
    damage: 85,
    bulletSpeed: 1280,
    range: 1550,
    spreadRad: 0.004,
    piercing: true,
    explosiveRadius: 0,
    ammoPerPickup: 14,
    baseMaxAmmo: 36,
    color: '#7bf1ff'
  },
  rocket: {
    id: 'rocket',
    name: 'Rocket Launcher',
    shortName: 'ROCKET',
    fireInterval: 0.92,
    damage: 105,
    bulletSpeed: 480,
    range: 660,
    spreadRad: 0.015,
    piercing: false,
    explosiveRadius: 88,
    ammoPerPickup: 7,
    baseMaxAmmo: 18,
    color: '#ff5232'
  }
};

export const UPGRADES: Record<UpgradeId, UpgradeConfig> = {
  vitality: {
    id: 'vitality',
    name: 'Combat Vitality',
    description: '+25 Max Health on every mission.',
    cost: 2,
    maxRank: 4,
    icon: '♥'
  },
  ammo_rig: {
    id: 'ammo_rig',
    name: 'Ammo Rig',
    description: '+30% max ammo capacity & bonus mission ammo.',
    cost: 2,
    maxRank: 3,
    icon: '▮'
  },
  field_regen: {
    id: 'field_regen',
    name: 'Field Auto-Heal',
    description: 'Unlock slow passive health regen (or speed it up if you already have it).',
    cost: 3,
    maxRank: 3,
    icon: '+'
  },
  squad_backup: {
    id: 'squad_backup',
    name: 'Wingman Deployment',
    description: 'Deploy into missions with an extra AI soldier at your side.',
    cost: 3,
    maxRank: 2,
    icon: '★'
  },
  bandolier: {
    id: 'bandolier',
    name: 'Grenade Bandolier',
    description: '+2 max & starting grenades per mission.',
    cost: 2,
    maxRank: 3,
    icon: '◉'
  },
  boots: {
    id: 'boots',
    name: 'Tactical Boots',
    description: '+14% movement speed for agile dodging.',
    cost: 2,
    maxRank: 3,
    icon: '»'
  }
};

export const PICKUP_SCORES: Record<PickupKind, number> = {
  ammo: 50,
  grenade: 50,
  medkit: 60,
  shield: 85,
  max_health: 100,
  auto_aim: 100,
  auto_shoot: 100,
  wingman: 150,
  dog: 140,
  weapon_smg: 110,
  weapon_assault: 125,
  weapon_sniper: 140,
  weapon_rocket: 160
};

export const ENEMY_SCORES = {
  rifleman: 150,
  grenadier: 250,
  turret: 350,
  siege_tank: 650,
  boss_tank: 1500
} as const;

export const GRENADE_CONFIG = {
  quickTapThreshold: 0.2,
  quickThrowRange: 230,
  minCookRange: 140,
  maxCookRange: 380,
  maxCookTime: 2.1,
  autoThrowFuseLeft: 0.28,
  quickFuseTime: 1.05,
  blastRadius: 96,
  playerDamage: 120,
  enemyDamage: 32
};

export const POWERUP_DURATIONS: Record<ActivePowerupKind, number> = {
  shield: 12,
  auto_aim: 14,
  auto_shoot: 12
};

export const POWERUP_META: Record<
  ActivePowerupKind,
  { name: string; symbol: string; color: string; fillRgba: string }
> = {
  shield: {
    name: 'SHIELD',
    symbol: '⛨',
    color: '#32b6f5',
    fillRgba: 'rgba(50, 182, 245, 0.36)'
  },
  auto_aim: {
    name: 'AUTO-AIM',
    symbol: '◎',
    color: '#c270ff',
    fillRgba: 'rgba(194, 112, 255, 0.36)'
  },
  auto_shoot: {
    name: 'AUTO-FIRE',
    symbol: '⚡',
    color: '#ffbe2e',
    fillRgba: 'rgba(255, 190, 46, 0.38)'
  }
};
