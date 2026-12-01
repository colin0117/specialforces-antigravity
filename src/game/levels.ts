import { LevelDefinition, Obstacle } from './types';

type ObsSpec = Omit<Obstacle, 'id'>;

function sandbag(x: number, y: number, w: number, h: number): ObsSpec {
  return {
    kind: 'sandbag',
    x,
    y,
    w,
    h,
    blocksMovement: true,
    blocksBullets: true,
    destructible: true,
    hp: 90,
    maxHp: 90
  };
}

function wall(x: number, y: number, w: number, h: number): ObsSpec {
  return {
    kind: 'wall',
    x,
    y,
    w,
    h,
    blocksMovement: true,
    blocksBullets: true,
    destructible: true,
    hp: 260,
    maxHp: 260
  };
}

function crate(x: number, y: number, w = 44, h = 44): ObsSpec {
  return {
    kind: 'crate',
    x,
    y,
    w,
    h,
    blocksMovement: true,
    blocksBullets: true,
    destructible: true,
    hp: 45,
    maxHp: 45
  };
}

function barrel(x: number, y: number): ObsSpec {
  return {
    kind: 'barrel',
    x,
    y,
    w: 32,
    h: 32,
    blocksMovement: true,
    blocksBullets: true,
    destructible: true,
    hp: 45,
    maxHp: 45
  };
}

function car(x: number, y: number, horizontal = true): ObsSpec {
  return {
    kind: 'car',
    x,
    y,
    w: horizontal ? 78 : 44,
    h: horizontal ? 44 : 78,
    blocksMovement: true,
    blocksBullets: true,
    destructible: true,
    hp: 95,
    maxHp: 95
  };
}

function lorry(x: number, y: number, horizontal = true): ObsSpec {
  return {
    kind: 'lorry',
    x,
    y,
    w: horizontal ? 124 : 54,
    h: horizontal ? 54 : 124,
    blocksMovement: true,
    blocksBullets: true,
    destructible: true,
    hp: 155,
    maxHp: 155
  };
}

function tree(x: number, y: number, size = 64): ObsSpec {
  return {
    kind: 'tree',
    x,
    y,
    w: size,
    h: size,
    blocksMovement: true,
    blocksBullets: true,
    destructible: false,
    hp: 9999,
    maxHp: 9999
  };
}

function rock(x: number, y: number, w = 74, h = 58): ObsSpec {
  return {
    kind: 'rock',
    x,
    y,
    w,
    h,
    blocksMovement: true,
    blocksBullets: true,
    destructible: false,
    hp: 9999,
    maxHp: 9999
  };
}

function building(x: number, y: number, w: number, h: number): ObsSpec {
  return {
    kind: 'building',
    x,
    y,
    w,
    h,
    blocksMovement: true,
    blocksBullets: true,
    destructible: false,
    hp: 9999,
    maxHp: 9999
  };
}

function water(x: number, y: number, w: number, h: number): ObsSpec {
  return {
    kind: 'water',
    x,
    y,
    w,
    h,
    blocksMovement: true,
    blocksBullets: false,
    destructible: false,
    hp: 9999,
    maxHp: 9999
  };
}

function bridge(x: number, y: number, w: number, h: number): ObsSpec {
  return {
    kind: 'bridge',
    x,
    y,
    w,
    h,
    blocksMovement: false,
    blocksBullets: false,
    destructible: false,
    hp: 9999,
    maxHp: 9999
  };
}

function rubble(x: number, y: number, w: number, h: number): ObsSpec {
  return {
    kind: 'rubble',
    x,
    y,
    w,
    h,
    blocksMovement: true,
    blocksBullets: true,
    destructible: true,
    hp: 110,
    maxHp: 110
  };
}

export const LEVELS: LevelDefinition[] = [
  // =========================================================================
  // LEVEL 1: JUNGLE OUTPOST — Objective: Eliminate All Enemies
  // =========================================================================
  {
    index: 0,
    name: 'Jungle Outpost',
    subtitle: 'Operation Green Viper',
    biome: 'jungle',
    objectiveType: 'eliminate_all',
    objectiveHeadline: 'CLEAR AREA OF HOSTILES',
    objectiveText: 'Eliminate all enemy forces in the jungle sector',
    width: 1920,
    height: 1520,
    playerStart: { x: 960, y: 1380 },
    roads: [
      { x: 890, y: 840, w: 140, h: 660 },
      { x: 340, y: 840, w: 1240, h: 120 },
      { x: 340, y: 310, w: 130, h: 620 },
      { x: 1450, y: 310, w: 130, h: 620 },
      { x: 340, y: 260, w: 1240, h: 120 }
    ],
    obstacles: [
      // Turquoise Jungle River splitting the lower half, with two wooden bridges
      water(0, 1080, 1920, 110),
      bridge(885, 1068, 150, 134),
      bridge(335, 1068, 140, 134),

      // Outpost shacks
      building(180, 110, 180, 120),
      building(1540, 110, 190, 125),
      building(840, 115, 240, 115),

      // Parked Military Cars & Lorries (explosive!)
      car(1085, 1225, true),
      car(615, 865, true),
      lorry(1135, 855, true),
      car(480, 520, false),
      lorry(1270, 500, false),
      car(680, 275, true),

      // Sandbag fortifications
      sandbag(780, 960, 110, 28),
      sandbag(1030, 960, 110, 28),
      sandbag(520, 740, 130, 28),
      sandbag(1270, 740, 130, 28),
      sandbag(860, 560, 200, 30),
      sandbag(610, 410, 120, 28),
      sandbag(1190, 410, 120, 28),
      sandbag(740, 270, 28, 100),
      sandbag(1152, 270, 28, 100),

      // Crates & explosive barrels
      crate(710, 965),
      crate(1170, 965),
      barrel(955, 810),
      barrel(590, 680),
      barrel(1310, 680),
      barrel(1090, 610),
      barrel(790, 610),
      crate(890, 480),
      crate(990, 480),
      barrel(950, 355),
      barrel(540, 330),
      barrel(1375, 330),
      crate(420, 210),
      crate(1430, 210),

      // Dense Lush Jungle Palm Canopy
      tree(70, 1240, 74),
      tree(170, 1350, 68),
      tree(255, 1240, 64),
      tree(495, 1370, 72),
      tree(575, 1255, 68),
      tree(660, 1410, 62),
      tree(1235, 1390, 70),
      tree(1315, 1255, 72),
      tree(1445, 1365, 66),
      tree(1560, 1245, 72),
      tree(1690, 1370, 68),
      tree(1785, 1250, 74),

      tree(75, 965, 68),
      tree(175, 910, 72),
      tree(95, 780, 66),
      tree(210, 730, 64),
      tree(1655, 960, 70),
      tree(1770, 880, 74),
      tree(1660, 750, 66),
      tree(1785, 690, 70),

      tree(90, 600, 72),
      tree(195, 535, 64),
      tree(95, 430, 68),
      tree(1690, 560, 74),
      tree(1795, 470, 66),
      tree(1685, 395, 64),

      tree(655, 620, 68),
      tree(735, 680, 60),
      tree(1180, 620, 68),
      tree(1110, 685, 60),
      tree(755, 435, 62),
      tree(1095, 435, 62),
      tree(520, 590, 60),
      tree(1355, 595, 60),

      tree(85, 290, 72),
      tree(80, 155, 68),
      tree(440, 125, 68),
      tree(545, 130, 70),
      tree(670, 120, 66),
      tree(1170, 120, 66),
      tree(1300, 130, 70),
      tree(1410, 125, 64),
      tree(1775, 285, 72),
      tree(1785, 150, 68)
    ],
    enemies: [
      // Bridge guards
      { kind: 'rifleman', x: 825, y: 925 },
      { kind: 'rifleman', x: 1085, y: 925 },
      // Mid-lane squads
      { kind: 'rifleman', x: 565, y: 700 },
      { kind: 'rifleman', x: 1325, y: 700 },
      { kind: 'grenadier', x: 960, y: 520 },
      // Flank patrols
      { kind: 'rifleman', x: 390, y: 510 },
      { kind: 'rifleman', x: 1510, y: 510 },
      { kind: 'rifleman', x: 655, y: 370 },
      { kind: 'rifleman', x: 1245, y: 370 },
      // North Outpost defenders
      { kind: 'turret', x: 960, y: 295 },
      { kind: 'grenadier', x: 530, y: 290 },
      { kind: 'rifleman', x: 1380, y: 290 }
    ],
    pickups: [
      { kind: 'dog', x: 830, y: 1390 },
      { kind: 'weapon_smg', x: 790, y: 1290 },
      { kind: 'ammo', x: 1120, y: 1315 },
      { kind: 'auto_aim', x: 400, y: 980 },
      { kind: 'medkit', x: 1510, y: 910 },
      { kind: 'weapon_assault', x: 390, y: 690 },
      { kind: 'grenade', x: 1510, y: 720 },
      { kind: 'shield', x: 960, y: 685 },
      { kind: 'wingman', x: 255, y: 460 },
      { kind: 'auto_shoot', x: 1620, y: 470 },
      { kind: 'ammo', x: 670, y: 470 },
      { kind: 'max_health', x: 1260, y: 470 },
      { kind: 'weapon_sniper', x: 290, y: 265 },
      { kind: 'medkit', x: 1560, y: 265 }
    ]
  },

  // =========================================================================
  // LEVEL 2: DESERT STRONGHOLD — Objective: Rescue the Hostage & Extract
  // =========================================================================
  {
    index: 1,
    name: 'Desert Stronghold',
    subtitle: 'Operation Sandstorm Rescue',
    biome: 'desert',
    objectiveType: 'rescue_hostage',
    objectiveHeadline: 'RESCUE HOSTAGE & EXTRACT',
    objectiveText: 'Free the hostage at the northern compound and escort them to Extraction',
    width: 2040,
    height: 1600,
    playerStart: { x: 240, y: 1410 },
    hostageStart: { x: 1740, y: 245 },
    extractionZone: { x: 240, y: 1370, radius: 74 },
    roads: [
      { x: 170, y: 1260, w: 1680, h: 125 },
      { x: 940, y: 220, w: 135, h: 1120 },
      { x: 240, y: 720, w: 1560, h: 120 },
      { x: 1640, y: 220, w: 130, h: 620 },
      { x: 240, y: 220, w: 1520, h: 120 }
    ],
    obstacles: [
      // Desert Convoy Cars & Lorries (explosive!)
      car(640, 1285, true),
      lorry(1275, 1275, true),
      car(1720, 1285, true),
      lorry(450, 740, true),
      car(1340, 745, true),
      car(1675, 530, false),
      lorry(810, 240, true),

      // Mesa rock formations & desert boulders
      rock(420, 1010, 130, 88),
      rock(640, 1040, 105, 80),
      rock(805, 985, 84, 66),
      rock(1125, 995, 86, 68),
      rock(1260, 1020, 145, 92),
      rock(1540, 990, 115, 86),
      rock(1720, 1030, 96, 74),
      rock(460, 480, 135, 90),
      rock(665, 505, 90, 68),
      rock(1140, 495, 86, 66),
      rock(1240, 470, 140, 92),
      rock(120, 920, 100, 95),
      rock(115, 520, 95, 85),
      rock(1820, 940, 110, 95),
      rock(1845, 560, 100, 85),

      // Oasis & canyon palm trees
      tree(110, 1135, 62),
      tree(280, 1030, 64),
      tree(535, 1435, 64),
      tree(1080, 1430, 66),
      tree(1610, 1430, 64),
      tree(270, 560, 62),
      tree(825, 450, 62),
      tree(1445, 420, 62),
      tree(520, 110, 64),
      tree(880, 105, 64),

      // Fortified Desert Compounds
      building(165, 110, 195, 110),
      building(1180, 100, 210, 110),
      building(1830, 115, 130, 220),
      building(1520, 95, 190, 90),

      // Sandbags & checkpoint cover
      sandbag(560, 1200, 120, 28),
      sandbag(880, 1120, 110, 28),
      sandbag(1130, 1200, 120, 28),
      sandbag(720, 680, 130, 28),
      sandbag(1180, 680, 130, 28),
      sandbag(1490, 620, 28, 120),
      sandbag(1540, 340, 140, 28),
      sandbag(1420, 220, 28, 110),
      sandbag(650, 340, 130, 28),

      // Crates & explosive barrels
      crate(620, 1135),
      barrel(1010, 1025),
      barrel(1390, 770),
      barrel(595, 765),
      crate(840, 780),
      crate(1120, 780),
      barrel(1610, 440),
      barrel(820, 310),
      barrel(1240, 310),
      crate(1560, 260),
      crate(420, 270)
    ],
    enemies: [
      { kind: 'rifleman', x: 615, y: 1165 },
      { kind: 'rifleman', x: 1180, y: 1165 },
      { kind: 'grenadier', x: 995, y: 920 },
      { kind: 'rifleman', x: 775, y: 645 },
      { kind: 'rifleman', x: 1235, y: 645 },
      { kind: 'turret', x: 1005, y: 540 },
      { kind: 'grenadier', x: 350, y: 760 },
      { kind: 'rifleman', x: 1620, y: 680 },
      { kind: 'rifleman', x: 700, y: 295 },
      { kind: 'grenadier', x: 1320, y: 280 },
      { kind: 'turret', x: 1580, y: 310 },
      { kind: 'rifleman', x: 1690, y: 380 },
      { kind: 'rifleman', x: 1750, y: 470 }
    ],
    pickups: [
      { kind: 'dog', x: 370, y: 1390 },
      { kind: 'weapon_assault', x: 430, y: 1305 },
      { kind: 'ammo', x: 790, y: 1325 },
      { kind: 'medkit', x: 1470, y: 1315 },
      { kind: 'shield', x: 320, y: 890 },
      { kind: 'wingman', x: 620, y: 860 },
      { kind: 'weapon_sniper', x: 1010, y: 770 },
      { kind: 'auto_aim', x: 1740, y: 780 },
      { kind: 'grenade', x: 1420, y: 560 },
      { kind: 'ammo', x: 560, y: 390 },
      { kind: 'auto_shoot', x: 1010, y: 280 },
      { kind: 'weapon_rocket', x: 360, y: 290 },
      { kind: 'max_health', x: 1470, y: 280 },
      { kind: 'medkit', x: 1640, y: 500 }
    ]
  },

  // =========================================================================
  // LEVEL 3: BESIEGED CITY — Objective: Destroy the Armored Tank Boss
  // =========================================================================
  {
    index: 2,
    name: 'Besieged City',
    subtitle: 'Operation Iron Curtain',
    biome: 'city',
    objectiveType: 'defeat_boss',
    objectiveHeadline: 'DESTROY THE TANK BOSS',
    objectiveText: 'Breach the city plaza and destroy the Ironclad Command Tank',
    width: 1960,
    height: 1680,
    playerStart: { x: 980, y: 1520 },
    roads: [
      { x: 890, y: 600, w: 180, h: 1040 },
      { x: 240, y: 1120, w: 1480, h: 140 },
      { x: 240, y: 690, w: 1480, h: 140 },
      { x: 240, y: 690, w: 140, h: 570 },
      { x: 1580, y: 690, w: 140, h: 570 },
      // Grand Boss Plaza at the north end
      { x: 460, y: 140, w: 1040, h: 480 }
    ],
    obstacles: [
      // City blocks
      building(440, 1290, 360, 210),
      building(1160, 1290, 360, 210),
      building(440, 880, 360, 190),
      building(1160, 880, 360, 190),
      building(80, 680, 130, 590),
      building(1750, 680, 130, 590),
      building(140, 160, 260, 440),
      building(1560, 160, 260, 440),

      // Abandoned Cars & Military Lorries on streets (explosive!)
      car(720, 1145, true),
      car(1165, 1145, true),
      lorry(450, 1140, true),
      lorry(1385, 1140, true),
      car(270, 995, false),
      car(1635, 995, false),
      car(740, 710, true),
      car(1140, 710, true),
      lorry(520, 190, true),
      lorry(1310, 190, true),

      // Urban park trees & boulevard planters
      tree(245, 1340, 64),
      tree(335, 1445, 62),
      tree(1615, 1340, 64),
      tree(1535, 1445, 62),
      tree(825, 1525, 58),
      tree(1080, 1525, 58),
      tree(455, 540, 60),
      tree(1445, 540, 60),
      tree(455, 145, 58),
      tree(1445, 145, 58),

      // Street barricades, rubble & cover
      sandbag(845, 1340, 110, 28),
      sandbag(1005, 1340, 110, 28),
      rubble(560, 1150, 90, 40),
      rubble(1290, 1150, 90, 40),
      sandbag(870, 950, 220, 30),
      rubble(310, 900, 58, 72),
      rubble(1590, 900, 58, 72),
      sandbag(620, 740, 110, 28),
      sandbag(1230, 740, 110, 28),

      // Plaza cover for boss battle (destructible!)
      rubble(640, 460, 110, 40),
      rubble(1210, 460, 110, 40),
      sandbag(640, 260, 100, 28),
      sandbag(1220, 260, 100, 28),

      // Crates & explosive barrels
      barrel(980, 1200),
      barrel(980, 840),
      barrel(835, 1045),
      barrel(1095, 1045),
      crate(510, 755),
      crate(1410, 755),
      barrel(780, 360),
      barrel(1160, 360),
      barrel(980, 510),
      crate(510, 355),
      crate(1410, 355)
    ],
    enemies: [
      { kind: 'rifleman', x: 890, y: 1295 },
      { kind: 'rifleman', x: 1065, y: 1295 },
      { kind: 'grenadier', x: 640, y: 1185 },
      { kind: 'grenadier', x: 1320, y: 1185 },
      { kind: 'turret', x: 980, y: 905 },
      { kind: 'rifleman', x: 310, y: 820 },
      { kind: 'rifleman', x: 1650, y: 820 },
      { kind: 'grenadier', x: 680, y: 705 },
      { kind: 'grenadier', x: 1280, y: 705 },
      // Plaza escorts + IRONCLAD COMMAND TANK BOSS
      { kind: 'rifleman', x: 560, y: 420 },
      { kind: 'rifleman', x: 1400, y: 420 },
      { kind: 'boss_tank', x: 980, y: 310 }
    ],
    pickups: [
      { kind: 'dog', x: 905, y: 1525 },
      { kind: 'weapon_assault', x: 850, y: 1445 },
      { kind: 'ammo', x: 1100, y: 1445 },
      { kind: 'shield', x: 310, y: 1185 },
      { kind: 'wingman', x: 1650, y: 1185 },
      { kind: 'medkit', x: 310, y: 755 },
      { kind: 'weapon_sniper', x: 1650, y: 755 },
      { kind: 'weapon_rocket', x: 980, y: 755 },
      { kind: 'ammo', x: 865, y: 790 },
      { kind: 'grenade', x: 1095, y: 790 },
      { kind: 'auto_aim', x: 520, y: 520 },
      { kind: 'auto_shoot', x: 1440, y: 520 },
      { kind: 'medkit', x: 545, y: 295 },
      { kind: 'ammo', x: 1415, y: 295 },
      { kind: 'max_health', x: 980, y: 590 }
    ]
  },

  // =========================================================================
  // LEVEL 4: DEFEND THE FLAG — Objective: Protect the Flag for 4 Escalating Waves
  // =========================================================================
  {
    index: 3,
    name: 'Defend the Flag',
    subtitle: 'Operation Last Stand',
    biome: 'hill',
    objectiveType: 'defend_waves',
    objectiveHeadline: 'DEFEND THE FLAG — 4 WAVES',
    objectiveText:
      'Protect the hilltop flag with your 4 allies against 4 escalating waves & siege tanks — if any enemy reaches the flag, the mission is lost!',
    width: 2000,
    height: 1760,
    playerStart: { x: 1000, y: 945 },
    hillCenter: { x: 1000, y: 880 },
    hillRadius: 315,
    flagPosition: { x: 1000, y: 880 },
    totalWaves: 4,
    startingAllies: [
      { x: 875, y: 745 },
      { x: 1125, y: 745 },
      { x: 875, y: 1015 },
      { x: 1125, y: 1015 }
    ],
    roads: [
      // 4 approach roads leading up the hill into the 4 base entrances
      { x: 940, y: 60, w: 120, h: 1640 },
      { x: 60, y: 820, w: 1880, h: 120 }
    ],
    obstacles: [
      // ---- Circular / Octagonal Hilltop Fortress Walls (destructible by Tank Shells!) ----
      // North-West quadrant wall
      wall(755, 610, 175, 34),
      wall(712, 644, 34, 166),
      wall(712, 610, 56, 56),
      // North-East quadrant wall
      wall(1070, 610, 175, 34),
      wall(1254, 644, 34, 166),
      wall(1232, 610, 56, 56),
      // South-West quadrant wall
      wall(755, 1116, 175, 34),
      wall(712, 950, 34, 166),
      wall(712, 1094, 56, 56),
      // South-East quadrant wall
      wall(1070, 1116, 175, 34),
      wall(1254, 950, 34, 166),
      wall(1232, 1094, 56, 56),

      // Inner tactical sandbag cover near each of the 4 entrances
      sandbag(955, 690, 90, 24),
      sandbag(955, 1046, 90, 24),
      sandbag(795, 835, 24, 90),
      sandbag(1181, 835, 24, 90),

      // Explosive barrels & vehicles along the outer hill approaches for ambush traps!
      barrel(984, 515),
      barrel(984, 1215),
      barrel(615, 864),
      barrel(1355, 864),
      car(855, 420, true),
      car(1080, 1295, true),
      lorry(455, 750, true),
      lorry(1420, 960, true),
      barrel(1120, 445),
      barrel(845, 1285),

      // Highland rocks & dense slope trees around the lower slopes
      rock(520, 470, 110, 82),
      rock(1375, 465, 112, 82),
      rock(525, 1205, 112, 84),
      rock(1365, 1200, 115, 84),
      rock(310, 620, 92, 74),
      rock(1600, 620, 92, 74),
      rock(310, 1060, 92, 74),
      rock(1600, 1060, 92, 74),

      tree(180, 240, 72),
      tree(350, 200, 66),
      tree(640, 220, 70),
      tree(1280, 210, 70),
      tree(1580, 220, 68),
      tree(1760, 260, 72),
      tree(180, 520, 68),
      tree(1760, 520, 68),
      tree(170, 1160, 70),
      tree(1760, 1160, 70),
      tree(200, 1460, 72),
      tree(420, 1510, 68),
      tree(690, 1490, 66),
      tree(1240, 1490, 68),
      tree(1540, 1500, 70),
      tree(1750, 1460, 72)
    ],
    // Wave 1 initial assault force approaching from North & South slopes
    enemies: [
      { kind: 'rifleman', x: 960, y: 210 },
      { kind: 'rifleman', x: 1040, y: 210 },
      { kind: 'rifleman', x: 890, y: 270 },
      { kind: 'rifleman', x: 1110, y: 270 },
      { kind: 'rifleman', x: 960, y: 1550 },
      { kind: 'rifleman', x: 1040, y: 1550 },
      { kind: 'rifleman', x: 890, y: 1490 },
      { kind: 'rifleman', x: 1110, y: 1490 }
    ],
    pickups: [
      // Supplies right inside the hilltop base
      { kind: 'weapon_assault', x: 930, y: 810 },
      { kind: 'weapon_rocket', x: 1070, y: 810 },
      { kind: 'weapon_sniper', x: 930, y: 950 },
      { kind: 'dog', x: 1070, y: 950 },
      { kind: 'ammo', x: 1000, y: 760 },
      { kind: 'ammo', x: 1000, y: 1000 },
      { kind: 'medkit', x: 860, y: 880 },
      { kind: 'medkit', x: 1140, y: 880 },
      { kind: 'grenade', x: 815, y: 700 },
      { kind: 'shield', x: 1185, y: 700 },
      { kind: 'auto_shoot', x: 815, y: 1060 },
      { kind: 'max_health', x: 1185, y: 1060 }
    ]
  }
];
