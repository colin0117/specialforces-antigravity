import { GRENADE_CONFIG, POWERUP_META, SOLDIER_CLASSES, WEAPONS } from './config';
import { GrenadeCookState, HudButtonRect, InputController } from './controls';
import {
  BiomeId,
  Bullet,
  DogAlly,
  Enemy,
  Explosion,
  ExtractionZone,
  FloatingText,
  Grenade,
  Hostage,
  LevelDefinition,
  Obstacle,
  Particle,
  Pickup,
  Player,
  SoldierClassId,
  VictorySequence,
  WeaponId,
  Wingman
} from './types';

export interface RenderState {
  time: number;
  level: LevelDefinition;
  obstacles: Obstacle[];
  pickups: Pickup[];
  player: Player;
  soldierClass: SoldierClassId;
  wingmen: Wingman[];
  dogs: DogAlly[];
  enemies: Enemy[];
  hostage: Hostage | null;
  extractionZone: ExtractionZone | null;
  bullets: Bullet[];
  grenades: Grenade[];
  explosions: Explosion[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  cameraX: number;
  cameraY: number;
  cameraZoom: number;
  shakeX: number;
  shakeY: number;
  score: number;
  highScore: number;
  medals: number;
  objectiveBanner: string;
  isFullscreen: boolean;
  isMuted: boolean;
  cookState: GrenadeCookState;
  input: InputController;
  enemiesRemaining: number;
  totalEnemies: number;
  deploySplashTimer: number;
  victorySequence: VictorySequence | null;
  waveBannerText: string;
  waveBannerTimer: number;
  isCustomizingControls: boolean;
}

const INK = '#19221c';

const BIOME_PALETTE: Record<
  BiomeId,
  { ground: string; groundAccent: string; road: string; roadBorder: string; buildingRoof: string; buildingTrim: string }
> = {
  jungle: {
    ground: '#6db84b',
    groundAccent: '#5da63e',
    road: '#dca75e',
    roadBorder: '#b78542',
    buildingRoof: '#7a8f99',
    buildingTrim: '#576870'
  },
  desert: {
    ground: '#e2ba6d',
    groundAccent: '#d3a858',
    road: '#c9964f',
    roadBorder: '#a67738',
    buildingRoof: '#c5a57d',
    buildingTrim: '#947855'
  },
  city: {
    ground: '#8f98a0',
    groundAccent: '#7e8790',
    road: '#4b545e',
    roadBorder: '#343b42',
    buildingRoof: '#626f7a',
    buildingTrim: '#455059'
  },
  hill: {
    ground: '#6a9652',
    groundAccent: '#5a8243',
    road: '#b59261',
    roadBorder: '#8d6f45',
    buildingRoof: '#7a848a',
    buildingTrim: '#565f64'
  }
};

export function renderGame(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  state: RenderState
): void {
  const { level, cameraX, cameraY, cameraZoom, shakeX, shakeY } = state;
  const palette = BIOME_PALETTE[level.biome];

  ctx.save();
  ctx.fillStyle = palette.ground;
  ctx.fillRect(0, 0, viewW, viewH);

  // World transform
  ctx.save();
  ctx.translate(viewW / 2 + shakeX, viewH / 2 + shakeY);
  ctx.scale(cameraZoom, cameraZoom);
  ctx.translate(-cameraX, -cameraY);

  drawGroundAndRoads(ctx, level, palette, state.time);
  drawWaterAndBridges(ctx, state.obstacles, state.time);

  if (state.extractionZone) {
    drawExtractionZone(ctx, state.extractionZone, state.hostage?.freed ?? false, state.time);
  }
  if (state.level.flagPosition) {
    drawHilltopFlag(ctx, state.level.flagPosition.x, state.level.flagPosition.y, state.time);
  }

  // Draw low/ground obstacles (sandbags, crates, barrels, cars, lorries, rubble, rocks, buildings)
  for (const obs of state.obstacles) {
    if (obs.kind !== 'water' && obs.kind !== 'bridge' && obs.kind !== 'tree') {
      drawObstacle(ctx, obs, palette, state.time);
    }
  }

  // Pickups
  for (const p of state.pickups) {
    drawPickup(ctx, p, state.time);
  }

  // Hostage
  const vSeq = state.victorySequence;
  if (state.hostage && !state.hostage.extracted && !(vSeq && vSeq.hostageBoarded)) {
    drawHostage(ctx, state.hostage, state.time);
  }

  // Wingmen & K9 Dogs (hide once boarded onto extraction chopper)
  for (const w of state.wingmen) {
    if (vSeq && vSeq.boardedWingmanIds.has(w.id)) continue;
    drawWingman(ctx, w);
  }
  for (const d of state.dogs) {
    if (vSeq && vSeq.boardedDogIds.has(d.id)) continue;
    drawDog(ctx, d, state.time);
  }

  // Enemies
  for (const e of state.enemies) {
    drawEnemy(ctx, e, state.time);
  }

  // Aim direction sight line (bright red when lined up on an enemy; subtle guide while rotating Aim Scope)
  if (!vSeq) {
    drawAimSightLine(
      ctx,
      state.player,
      state.obstacles,
      state.enemies,
      viewW,
      viewH,
      cameraZoom,
      state.input.isAimingManually()
    );
  }

  // Player (hide once boarded onto extraction chopper)
  if (!(vSeq && vSeq.playerBoarded)) {
    drawPlayer(ctx, state.player, state.soldierClass, state.time);
  }

  // Auto-aim lock-on indicator
  if (state.player.activePowerup?.kind === 'auto_aim' && state.player.lockedTargetId !== null) {
    const target = state.enemies.find((e) => e.id === state.player.lockedTargetId);
    if (target) {
      drawLockOnReticle(ctx, target.x, target.y, target.radius + 10, state.time);
    }
  }

  // Grenade cooking dotted arc + landing circle (clean modern vector style!)
  if (state.cookState.cooking && state.player.grenades > 0) {
    drawGrenadeCookPreview(ctx, state.player, state.cookState, state.time);
  }

  // Bullets
  for (const b of state.bullets) {
    drawBullet(ctx, b);
  }

  // Airborne / live grenades
  for (const g of state.grenades) {
    drawGrenade(ctx, g, state.time);
  }

  // Trees drawn ABOVE units for nice canopy depth (slightly translucent when player is underneath)
  for (const obs of state.obstacles) {
    if (obs.kind === 'tree') {
      drawPalmTree(ctx, obs, state.player, state.time);
    }
  }

  // Explosions & particles
  for (const ex of state.explosions) {
    drawExplosion(ctx, ex);
  }
  for (const pt of state.particles) {
    drawParticle(ctx, pt);
  }
  for (const ft of state.floatingTexts) {
    drawFloatingText(ctx, ft);
  }

  // Extraction Helicopter drawn ABOVE canopy & units during victory outro!
  if (vSeq && vSeq.phase !== 'emblem') {
    drawExtractionChopper(ctx, vSeq, state.time);
  }

  // World border frame
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.strokeRect(0, 0, level.width, level.height);

  ctx.restore();

  // Screen-space HUD overlays
  drawBossBarIfActive(ctx, viewW, state.enemies);
  drawTopLeftHud(ctx, viewW, state);
  drawTopRightMinimap(ctx, viewW, viewH, state);
  if (state.input.showTouchControls && !vSeq) {
    drawTouchControls(ctx, viewW, viewH, state);
  }
  if (state.deploySplashTimer > 0 && !vSeq) {
    drawDeploySplash(ctx, viewW, viewH, state);
  }
  if (state.waveBannerTimer > 0 && !vSeq && state.deploySplashTimer <= 0) {
    drawWaveBanner(ctx, viewW, viewH, state.waveBannerText, state.waveBannerTimer);
  }
  if (vSeq && (vSeq.phase === 'emblem' || (vSeq.phase === 'chopper_in' && vSeq.phaseTimer < 0.7))) {
    drawMissionSuccessEmblem(ctx, viewW, viewH, state.level.name, vSeq);
  }

  ctx.restore();
}

function drawGroundAndRoads(
  ctx: CanvasRenderingContext2D,
  level: LevelDefinition,
  palette: (typeof BIOME_PALETTE)[BiomeId],
  _time: number
): void {
  ctx.fillStyle = palette.ground;
  ctx.fillRect(0, 0, level.width, level.height);

  // Subtle decorative biome texture patches
  ctx.fillStyle = palette.groundAccent;
  const step = 120;
  for (let y = 40; y < level.height; y += step) {
    for (let x = 40; x < level.width; x += step) {
      const hash = ((x * 73856093) ^ (y * 19349663)) & 255;
      if (hash % 3 === 0) {
        if (level.biome === 'jungle') {
          ctx.beginPath();
          ctx.ellipse(x + (hash % 25), y + ((hash * 7) % 25), 18, 9, 0.3, 0, Math.PI * 2);
          ctx.fill();
        } else if (level.biome === 'desert') {
          ctx.beginPath();
          ctx.ellipse(x, y, 32, 7, -0.15, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(x, y, 54, 54);
        }
      }
    }
  }

  // Roads
  for (const r of level.roads) {
    ctx.fillStyle = palette.roadBorder;
    roundRect(ctx, r.x - 5, r.y - 5, r.w + 10, r.h + 10, 18);
    ctx.fill();

    ctx.fillStyle = palette.road;
    roundRect(ctx, r.x, r.y, r.w, r.h, 14);
    ctx.fill();

    // City lane dashes
    if (level.biome === 'city') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 224, 102, 0.55)';
      ctx.lineWidth = 4;
      ctx.setLineDash([20, 18]);
      ctx.beginPath();
      if (r.w > r.h && r.h < 220) {
        ctx.moveTo(r.x + 18, r.y + r.h / 2);
        ctx.lineTo(r.x + r.w - 18, r.y + r.h / 2);
      } else if (r.h >= r.w && r.w < 220) {
        ctx.moveTo(r.x + r.w / 2, r.y + 18);
        ctx.lineTo(r.x + r.w / 2, r.y + r.h - 18);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  // Tiered hilltop plateau contours for Defend the Hill!
  if (level.hillCenter && level.hillRadius) {
    const { x: hx, y: hy } = level.hillCenter;
    const hr = level.hillRadius;
    const tiers = [
      { r: hr + 230, fill: 'rgba(126, 168, 92, 0.36)', stroke: 'rgba(54, 78, 42, 0.45)' },
      { r: hr + 115, fill: 'rgba(148, 184, 106, 0.42)', stroke: 'rgba(54, 78, 42, 0.55)' },
      { r: hr + 16, fill: '#94ad75', stroke: '#4d613e' },
      { r: hr - 12, fill: '#a9b58e', stroke: 'rgba(255, 255, 255, 0.16)' }
    ];
    for (const tier of tiers) {
      ctx.fillStyle = tier.fill;
      ctx.strokeStyle = tier.stroke;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(hx, hy, tier.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Tactical base insignia ring at hill summit
    ctx.strokeStyle = 'rgba(255, 212, 71, 0.28)';
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.arc(hx, hy, 96, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawWaterAndBridges(ctx: CanvasRenderingContext2D, obstacles: Obstacle[], time: number): void {
  // Draw water first
  for (const obs of obstacles) {
    if (obs.kind !== 'water') continue;
    // Banks
    ctx.fillStyle = '#c49654';
    ctx.fillRect(obs.x, obs.y - 8, obs.w, obs.h + 16);
    ctx.fillStyle = '#1fb6cc';
    ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
    // Deep center stripe
    ctx.fillStyle = '#189cb0';
    ctx.fillRect(obs.x, obs.y + 18, obs.w, obs.h - 36);

    // Animated ripples
    ctx.strokeStyle = 'rgba(220, 252, 255, 0.55)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    const offset = (time * 36) % 90;
    for (let x = obs.x - 90 + offset; x < obs.x + obs.w + 90; x += 90) {
      ctx.beginPath();
      ctx.moveTo(x, obs.y + 28);
      ctx.lineTo(x + 34, obs.y + 28);
      ctx.moveTo(x + 25, obs.y + obs.h - 28);
      ctx.lineTo(x + 62, obs.y + obs.h - 28);
      ctx.stroke();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(obs.x, obs.y);
    ctx.lineTo(obs.x + obs.w, obs.y);
    ctx.moveTo(obs.x, obs.y + obs.h);
    ctx.lineTo(obs.x + obs.w, obs.y + obs.h);
    ctx.stroke();
  }

  // Draw bridges on top of water
  for (const obs of obstacles) {
    if (obs.kind !== 'bridge') continue;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(obs.x + 6, obs.y + 6, obs.w, obs.h);

    ctx.fillStyle = '#9c6838';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    roundRect(ctx, obs.x, obs.y, obs.w, obs.h, 6);
    ctx.fill();
    ctx.stroke();

    // Wooden planks
    ctx.strokeStyle = '#633f1e';
    ctx.lineWidth = 2.5;
    const plankStep = 15;
    for (let py = obs.y + plankStep; py < obs.y + obs.h - 4; py += plankStep) {
      ctx.beginPath();
      ctx.moveTo(obs.x + 4, py);
      ctx.lineTo(obs.x + obs.w - 4, py);
      ctx.stroke();
    }

    // Side rails & posts
    ctx.fillStyle = '#734822';
    ctx.fillRect(obs.x, obs.y, 10, obs.h);
    ctx.fillRect(obs.x + obs.w - 10, obs.y, 10, obs.h);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(obs.x, obs.y, 10, obs.h);
    ctx.strokeRect(obs.x + obs.w - 10, obs.y, 10, obs.h);
  }
}

function drawHilltopFlag(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
  const pulse = 0.5 + 0.5 * Math.sin(time * 5.5);
  const wave = Math.sin(time * 7) * 5;
  ctx.save();
  ctx.translate(x, y);

  // Subtle capture perimeter ring (if any enemy steps inside this ring, the flag is lost!)
  ctx.fillStyle = `rgba(255, 212, 71, ${0.12 + pulse * 0.08})`;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `rgba(255, 212, 71, ${0.55 + pulse * 0.35})`;
  ctx.lineWidth = 2.6;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Stone pedestal base
  ctx.fillStyle = '#5f6970';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Tall steel flagpole
  ctx.strokeStyle = '#dce6e0';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -54);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Gold finial ball at top
  ctx.fillStyle = '#ffd447';
  ctx.beginPath();
  ctx.arc(0, -56, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Animated waving Special Forces emerald & gold banner!
  ctx.fillStyle = '#1f7a44';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(2, -52);
  ctx.quadraticCurveTo(18, -56 + wave * 0.6, 36, -49 + wave);
  ctx.lineTo(36, -27 + wave);
  ctx.quadraticCurveTo(18, -33 + wave * 0.6, 2, -29);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gold star on flag
  drawMiniStar(ctx, 18, -40 + wave * 0.45, 7, '#ffd447');

  // Crisp label beneath pedestal
  ctx.font = '900 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.strokeText('DEFEND FLAG', 0, 26);
  ctx.fillStyle = '#ffd447';
  ctx.fillText('DEFEND FLAG', 0, 26);
  ctx.restore();
}

function drawExtractionZone(
  ctx: CanvasRenderingContext2D,
  zone: ExtractionZone,
  active: boolean,
  time: number
): void {
  const pulse = 0.5 + 0.5 * Math.sin(time * 5);
  ctx.save();
  ctx.fillStyle = active ? `rgba(52, 211, 105, ${0.22 + pulse * 0.16})` : 'rgba(255, 255, 255, 0.12)';
  ctx.beginPath();
  ctx.arc(zone.x, zone.y, zone.radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = active ? '#3ef07a' : '#d2ddd6';
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.arc(zone.x, zone.y, zone.radius - 4, time * 0.7, time * 0.7 + Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Helipad H
  ctx.fillStyle = active ? '#d9ffe6' : 'rgba(255,255,255,0.65)';
  ctx.font = '900 32px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('H', zone.x, zone.y - 6);
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillText(active ? 'EXTRACT!' : 'EVAC PAD', zone.x, zone.y + 24);
  ctx.restore();
}

function drawObstacle(
  ctx: CanvasRenderingContext2D,
  obs: Obstacle,
  palette: (typeof BIOME_PALETTE)[BiomeId],
  time: number
): void {
  ctx.save();
  // Drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  roundRect(ctx, obs.x + 5, obs.y + 6, obs.w, obs.h, 8);
  ctx.fill();

  if (obs.kind === 'sandbag') {
    ctx.fillStyle = '#c8af7b';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    roundRect(ctx, obs.x, obs.y, obs.w, obs.h, 9);
    ctx.fill();
    ctx.stroke();

    // Individual bags lines
    ctx.strokeStyle = '#7e6a45';
    ctx.lineWidth = 2;
    if (obs.w >= obs.h) {
      for (let bx = obs.x + 24; bx < obs.x + obs.w - 10; bx += 24) {
        ctx.beginPath();
        ctx.moveTo(bx, obs.y + 3);
        ctx.lineTo(bx, obs.y + obs.h - 3);
        ctx.stroke();
      }
    } else {
      for (let by = obs.y + 24; by < obs.y + obs.h - 10; by += 24) {
        ctx.beginPath();
        ctx.moveTo(obs.x + 3, by);
        ctx.lineTo(obs.x + obs.w - 3, by);
        ctx.stroke();
      }
    }
  } else if (obs.kind === 'wall') {
    // Reinforced concrete hilltop fortress wall (destructible by siege tank shells!)
    ctx.fillStyle = '#6c7780';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    roundRect(ctx, obs.x, obs.y, obs.w, obs.h, 5);
    ctx.fill();
    ctx.stroke();

    // Inner stone bevel & block seams
    ctx.fillStyle = '#8b97a0';
    ctx.fillRect(obs.x + 4, obs.y + 4, Math.max(4, obs.w - 8), Math.max(4, obs.h - 10));
    ctx.strokeStyle = '#475159';
    ctx.lineWidth = 2;
    if (obs.w >= obs.h) {
      for (let wx = obs.x + 34; wx < obs.x + obs.w - 14; wx += 34) {
        ctx.beginPath();
        ctx.moveTo(wx, obs.y + 3);
        ctx.lineTo(wx, obs.y + obs.h - 3);
        ctx.stroke();
      }
    } else {
      for (let wy = obs.y + 34; wy < obs.y + obs.h - 14; wy += 34) {
        ctx.beginPath();
        ctx.moveTo(obs.x + 3, wy);
        ctx.lineTo(obs.x + obs.w - 3, wy);
        ctx.stroke();
      }
    }
  } else if (obs.kind === 'crate') {
    ctx.fillStyle = '#b97b3c';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    roundRect(ctx, obs.x, obs.y, obs.w, obs.h, 5);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#76491e';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(obs.x + 6, obs.y + 6, obs.w - 12, obs.h - 12);
    ctx.beginPath();
    ctx.moveTo(obs.x + 6, obs.y + 6);
    ctx.lineTo(obs.x + obs.w - 6, obs.y + obs.h - 6);
    ctx.stroke();
  } else if (obs.kind === 'barrel') {
    const cx = obs.x + obs.w / 2;
    const cy = obs.y + obs.h / 2;
    const r = obs.w / 2;
    ctx.fillStyle = '#dc3c2e';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hazard ring
    ctx.fillStyle = '#ffd147';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.56, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dc3c2e';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.25, 0, Math.PI * 2);
    ctx.fill();
  } else if (obs.kind === 'car') {
    drawCar(ctx, obs);
  } else if (obs.kind === 'lorry') {
    drawLorry(ctx, obs);
  } else if (obs.kind === 'rock') {
    ctx.fillStyle = '#a9855a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    roundRect(ctx, obs.x, obs.y, obs.w, obs.h, 22);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#c4a071';
    roundRect(ctx, obs.x + 10, obs.y + 8, obs.w - 26, obs.h - 24, 14);
    ctx.fill();
  } else if (obs.kind === 'rubble') {
    ctx.fillStyle = '#757d84';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    roundRect(ctx, obs.x, obs.y, obs.w, obs.h, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#9aa3aa';
    ctx.fillRect(obs.x + 10, obs.y + 8, obs.w * 0.35, obs.h * 0.45);
    ctx.fillRect(obs.x + obs.w * 0.55, obs.y + 12, obs.w * 0.32, obs.h * 0.45);
  } else if (obs.kind === 'building') {
    ctx.fillStyle = palette.buildingTrim;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    roundRect(ctx, obs.x, obs.y, obs.w, obs.h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = palette.buildingRoof;
    roundRect(ctx, obs.x + 8, obs.y + 8, obs.w - 16, obs.h - 16, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Corrugated ribs or roof vent detail
    for (let rx = obs.x + 24; rx < obs.x + obs.w - 20; rx += 22) {
      ctx.beginPath();
      ctx.moveTo(rx, obs.y + 12);
      ctx.lineTo(rx, obs.y + obs.h - 12);
      ctx.stroke();
    }
  }

  // Damage cracks on non-explosive destructibles
  if (obs.destructible && obs.kind !== 'barrel' && obs.kind !== 'car' && obs.kind !== 'lorry' && obs.hp < obs.maxHp * 0.72) {
    ctx.strokeStyle = '#2a1a12';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(obs.x + obs.w * 0.3, obs.y + obs.h * 0.25);
    ctx.lineTo(obs.x + obs.w * 0.55, obs.y + obs.h * 0.6);
    ctx.lineTo(obs.x + obs.w * 0.75, obs.y + obs.h * 0.45);
    ctx.stroke();
  }

  // Progressive Damage Flames on barrels, cars & lorries — grow larger closer to exploding!
  if ((obs.kind === 'barrel' || obs.kind === 'car' || obs.kind === 'lorry') && obs.hp < obs.maxHp) {
    const damageRatio = Math.max(0.08, Math.min(1, 1 - obs.hp / obs.maxHp));
    drawDamageFlames(ctx, obs, damageRatio, time);
  }

  ctx.restore();
}

function drawCar(ctx: CanvasRenderingContext2D, obs: Obstacle): void {
  const horiz = obs.w >= obs.h;
  const cx = obs.x + obs.w / 2;
  const cy = obs.y + obs.h / 2;
  const len = horiz ? obs.w : obs.h;
  const wid = horiz ? obs.h : obs.w;

  ctx.save();
  ctx.translate(cx, cy);
  if (!horiz) ctx.rotate(Math.PI / 2);

  // Tires
  ctx.fillStyle = '#222629';
  ctx.fillRect(-len * 0.38, -wid * 0.54, 14, 6);
  ctx.fillRect(len * 0.2, -wid * 0.54, 14, 6);
  ctx.fillRect(-len * 0.38, wid * 0.54 - 6, 14, 6);
  ctx.fillRect(len * 0.2, wid * 0.54 - 6, 14, 6);

  // Body color varied cleanly by id
  const carColors = ['#536e42', '#3d7299', '#b8683a', '#6b7882'];
  const bodyColor = carColors[obs.id % carColors.length];
  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  roundRect(ctx, -len / 2, -wid / 2, len, wid, 10);
  ctx.fill();
  ctx.stroke();

  // Windshield & rear window
  ctx.fillStyle = '#2b404d';
  roundRect(ctx, 4, -wid * 0.36, 13, wid * 0.72, 3);
  ctx.fill();
  ctx.stroke();
  roundRect(ctx, -len * 0.34, -wid * 0.34, 10, wid * 0.68, 3);
  ctx.fill();
  ctx.stroke();

  // Roof highlight
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, -len * 0.18, -wid * 0.32, len * 0.26, wid * 0.64, 4);
  ctx.fill();

  // Headlights & taillights
  ctx.fillStyle = '#fff099';
  ctx.fillRect(len / 2 - 4, -wid * 0.34, 4, 7);
  ctx.fillRect(len / 2 - 4, wid * 0.34 - 7, 4, 7);
  ctx.fillStyle = '#e83e2c';
  ctx.fillRect(-len / 2, -wid * 0.34, 4, 7);
  ctx.fillRect(-len / 2, wid * 0.34 - 7, 4, 7);

  ctx.restore();
}

function drawLorry(ctx: CanvasRenderingContext2D, obs: Obstacle): void {
  const horiz = obs.w >= obs.h;
  const cx = obs.x + obs.w / 2;
  const cy = obs.y + obs.h / 2;
  const len = horiz ? obs.w : obs.h;
  const wid = horiz ? obs.h : obs.w;

  ctx.save();
  ctx.translate(cx, cy);
  if (!horiz) ctx.rotate(Math.PI / 2);

  // Heavy truck tires
  ctx.fillStyle = '#202427';
  const wheelXs = [-len * 0.4, -len * 0.15, len * 0.28];
  for (const wx of wheelXs) {
    ctx.fillRect(wx, -wid * 0.55, 16, 6);
    ctx.fillRect(wx, wid * 0.55 - 6, 16, 6);
  }

  // Rear military canvas cargo bed
  const bedLen = len * 0.68;
  ctx.fillStyle = '#6c7c4e';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  roundRect(ctx, -len / 2, -wid / 2, bedLen, wid, 7);
  ctx.fill();
  ctx.stroke();

  // Canvas ribbing
  ctx.strokeStyle = 'rgba(25, 34, 28, 0.35)';
  ctx.lineWidth = 2.2;
  for (let rx = -len / 2 + 16; rx < -len / 2 + bedLen - 10; rx += 18) {
    ctx.beginPath();
    ctx.moveTo(rx, -wid / 2 + 4);
    ctx.lineTo(rx, wid / 2 - 4);
    ctx.stroke();
  }

  // Front cab
  const cabX = -len / 2 + bedLen + 2;
  const cabLen = len - bedLen - 2;
  ctx.fillStyle = '#4e5d3a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  roundRect(ctx, cabX, -wid * 0.46, cabLen, wid * 0.92, 8);
  ctx.fill();
  ctx.stroke();

  // Cab windshield
  ctx.fillStyle = '#2c4452';
  roundRect(ctx, cabX + cabLen * 0.38, -wid * 0.34, cabLen * 0.34, wid * 0.68, 3);
  ctx.fill();
  ctx.stroke();

  // Headlights
  ctx.fillStyle = '#fff099';
  ctx.fillRect(len / 2 - 4, -wid * 0.34, 4, 8);
  ctx.fillRect(len / 2 - 4, wid * 0.34 - 8, 4, 8);

  ctx.restore();
}

function drawDamageFlames(
  ctx: CanvasRenderingContext2D,
  obs: Obstacle,
  damageRatio: number,
  time: number
): void {
  const cx = obs.x + obs.w / 2;
  const cy = obs.y + obs.h / 2;
  const baseScale = obs.kind === 'lorry' ? 1.35 : obs.kind === 'car' ? 1.1 : 0.85;
  // Flame grows smoothly from small tongue when slightly hit -> large roaring fire right before exploding
  const size = (10 + damageRatio * 24) * baseScale;
  const speed = 9 + damageRatio * 12;

  const flameCount = damageRatio > 0.55 && obs.kind !== 'barrel' ? 3 : damageRatio > 0.35 ? 2 : 1;

  for (let i = 0; i < flameCount; i++) {
    const offX = flameCount === 1 ? 0 : (i - (flameCount - 1) / 2) * (obs.w * 0.24);
    const offY = flameCount === 1 ? 0 : ((i % 2) * 2 - 1) * (obs.h * 0.14);
    const fx = cx + offX;
    const fy = cy + offY;
    const flicker = 0.86 + 0.24 * Math.sin(time * speed + obs.id * 1.7 + i * 2.3);
    const sway = Math.cos(time * (speed * 0.7) + i * 1.9) * (3 + damageRatio * 4);
    const h = size * flicker;
    const w = size * 0.68 * (0.9 + 0.15 * Math.cos(time * speed + i));

    ctx.save();
    ctx.translate(fx, fy);

    // Outer red-orange flame glow
    ctx.fillStyle = 'rgba(255, 76, 28, 0.26)';
    ctx.beginPath();
    ctx.arc(0, -h * 0.2, w * 1.15, 0, Math.PI * 2);
    ctx.fill();

    // Outer cel-shaded crimson/orange tongue
    ctx.fillStyle = '#ff4b1f';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-w * 0.65, 4);
    ctx.quadraticCurveTo(-w * 0.8, -h * 0.55, sway, -h);
    ctx.quadraticCurveTo(w * 0.8, -h * 0.55, w * 0.65, 4);
    ctx.quadraticCurveTo(0, 10, -w * 0.65, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Middle bright orange flame
    ctx.fillStyle = '#ff981a';
    ctx.beginPath();
    ctx.moveTo(-w * 0.42, 3);
    ctx.quadraticCurveTo(-w * 0.5, -h * 0.42, sway * 0.7, -h * 0.72);
    ctx.quadraticCurveTo(w * 0.5, -h * 0.42, w * 0.42, 3);
    ctx.closePath();
    ctx.fill();

    // Hot yellow core
    ctx.fillStyle = '#fff275';
    ctx.beginPath();
    ctx.moveTo(-w * 0.22, 2);
    ctx.quadraticCurveTo(-w * 0.26, -h * 0.24, sway * 0.4, -h * 0.42);
    ctx.quadraticCurveTo(w * 0.26, -h * 0.24, w * 0.22, 2);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}

function drawPalmTree(ctx: CanvasRenderingContext2D, obs: Obstacle, player: Player, time: number): void {
  const cx = obs.x + obs.w / 2;
  const cy = obs.y + obs.h / 2;
  const r = obs.w * 0.58;
  const distToPlayer = Math.hypot(player.x - cx, player.y - cy);
  const alpha = distToPlayer < r + 24 ? 0.58 : 1;

  ctx.save();
  ctx.globalAlpha = alpha;
  // Soft shadow
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.arc(cx + 8, cy + 10, r * 0.85, 0, Math.PI * 2);
  ctx.fill();

  // Trunk center
  ctx.fillStyle = '#8b5a2b';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cel-shaded palm fronds
  const sway = Math.sin(time * 1.8 + cx * 0.02) * 0.06;
  const fronds = 7;
  for (let i = 0; i < fronds; i++) {
    const a = (i / fronds) * Math.PI * 2 + sway;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = i % 2 === 0 ? '#3ea438' : '#52bf43';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(r * 0.55, -15, r, -2);
    ctx.quadraticCurveTo(r * 0.55, 15, 0, 0);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Coconuts center
  ctx.fillStyle = '#5c3b1c';
  ctx.beginPath();
  ctx.arc(cx - 3, cy - 2, 4, 0, Math.PI * 2);
  ctx.arc(cx + 4, cy + 2, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawPickup(ctx: CanvasRenderingContext2D, p: Pickup, time: number): void {
  const bob = Math.sin(time * 4.2 + p.bobOffset) * 3.5;
  const x = p.x;
  const y = p.y + bob;

  ctx.save();
  const meta = getPickupMeta(p.kind);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 17, 17, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Free-form iconic pickups (NO square box!) for Shield, Ally Helmet, and Red Cross Medkit
  if (p.kind === 'shield') {
    drawFreeShieldIcon(ctx, x, y);
  } else if (p.kind === 'wingman') {
    drawFreeHelmetIcon(ctx, x, y);
  } else if (p.kind === 'medkit') {
    drawFreeMedCrossIcon(ctx, x, y);
  } else {
    const isWeapon = p.kind.startsWith('weapon_');
    const boxW = isWeapon ? 42 : 34;
    const boxH = 34;

    ctx.fillStyle = meta.bg;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    roundRect(ctx, x - boxW / 2, y - boxH / 2, boxW, boxH, 8);
    ctx.fill();
    ctx.stroke();

    // Inner highlight
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    roundRect(ctx, x - boxW / 2 + 4, y - boxH / 2 + 3, boxW - 8, 9, 4);
    ctx.fill();

    // Custom crisp icons for Ammo Box, Guns, Grenade & War Dog!
    if (p.kind === 'ammo') {
      drawAmmoBoxIcon(ctx, x, y + 1);
    } else if (p.kind === 'grenade') {
      drawGrenadeIcon(ctx, x, y + 1, 0.78);
    } else if (p.kind === 'dog') {
      drawDogPickupIcon(ctx, x, y + 1);
    } else if (isWeapon) {
      const wId = p.kind.replace('weapon_', '') as WeaponId;
      drawShootButtonWeaponIcon(ctx, x, y + 1, wId, 0.68);
    } else {
      ctx.fillStyle = meta.fg;
      ctx.font = '900 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(meta.symbol, x, y + 1);
    }
  }

  // Small crisp label beneath
  ctx.font = '800 9.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.strokeText(meta.label, x, y + 27);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(meta.label, x, y + 27);
  ctx.restore();
}

function drawFreeShieldIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  // Soft blue outer halo
  ctx.fillStyle = 'rgba(50, 182, 245, 0.25)';
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fill();

  // Large bold blue heraldic shield
  ctx.fillStyle = '#1f9bf0';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(0, -19);
  ctx.lineTo(16, -12);
  ctx.lineTo(14, 3);
  ctx.quadraticCurveTo(10, 14, 0, 20);
  ctx.quadraticCurveTo(-10, 14, -14, 3);
  ctx.lineTo(-16, -12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bright sky-blue right-half cel bevel
  ctx.fillStyle = '#5cd4ff';
  ctx.beginPath();
  ctx.moveTo(0, -15);
  ctx.lineTo(12, -9.5);
  ctx.lineTo(10.5, 2.5);
  ctx.quadraticCurveTo(7.5, 11, 0, 15.5);
  ctx.closePath();
  ctx.fill();

  // Crisp inner white shine streak
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-9, -9);
  ctx.lineTo(-8, 1);
  ctx.stroke();
  ctx.restore();
}

function drawFreeHelmetIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  ctx.save();
  ctx.translate(cx, cy + 2);
  // Combat helmet dome (tactical blue-steel ally color)
  ctx.fillStyle = '#2d76e0';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(0, -2, 16, Math.PI, 0, false);
  ctx.lineTo(18, 4);
  ctx.quadraticCurveTo(18, 8, 13, 8);
  ctx.lineTo(-13, 8);
  ctx.quadraticCurveTo(-18, 8, -18, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Helmet top highlight
  ctx.fillStyle = '#6eb4ff';
  ctx.beginPath();
  ctx.ellipse(-4, -9, 7, 3.5, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Camo band / visor rim
  ctx.fillStyle = '#1b4a94';
  ctx.fillRect(-15, 1, 30, 5);
  ctx.strokeRect(-15, 1, 30, 5);

  // Chin strap hanging subtly
  ctx.strokeStyle = '#332920';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-10, 8);
  ctx.quadraticCurveTo(0, 16, 10, 8);
  ctx.stroke();

  // Small white tactical star on front of helmet
  drawMiniStar(ctx, 0, -5, 5, '#ffffff');
  ctx.restore();
}

function drawFreeMedCrossIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  // Crisp white backing rim so the big red cross pops on jungle grass, desert sand, and dark asphalt!
  const arm = 18;
  const thick = 11;

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-thick / 2 - 2, -arm - 2);
  ctx.lineTo(thick / 2 + 2, -arm - 2);
  ctx.lineTo(thick / 2 + 2, -thick / 2 - 2);
  ctx.lineTo(arm + 2, -thick / 2 - 2);
  ctx.lineTo(arm + 2, thick / 2 + 2);
  ctx.lineTo(thick / 2 + 2, thick / 2 + 2);
  ctx.lineTo(thick / 2 + 2, arm + 2);
  ctx.lineTo(-thick / 2 - 2, arm + 2);
  ctx.lineTo(-thick / 2 - 2, thick / 2 + 2);
  ctx.lineTo(-arm - 2, thick / 2 + 2);
  ctx.lineTo(-arm - 2, -thick / 2 - 2);
  ctx.lineTo(-thick / 2 - 2, -thick / 2 - 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bold vibrant RED CROSS
  ctx.fillStyle = '#e82c2c';
  ctx.fillRect(-thick / 2, -arm, thick, arm * 2);
  ctx.fillRect(-arm, -thick / 2, arm * 2, thick);

  // Subtle top glossy highlight
  ctx.fillStyle = '#ff6b6b';
  ctx.fillRect(-thick / 2 + 2, -arm + 2, thick - 4, 6);
  ctx.fillRect(-arm + 2, -thick / 2 + 2, 7, 4);
  ctx.restore();
}

function drawAmmoBoxIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  // Carry handle
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-5, -8);
  ctx.lineTo(-5, -11);
  ctx.lineTo(5, -11);
  ctx.lineTo(5, -8);
  ctx.stroke();

  // Military olive-green metal ammo box
  ctx.fillStyle = '#4e6b35';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  roundRect(ctx, -11, -7, 22, 16, 2.5);
  ctx.fill();
  ctx.stroke();

  // Lid seam
  ctx.fillStyle = '#3b5227';
  ctx.fillRect(-11, -7, 22, 5);
  ctx.strokeRect(-11, -7, 22, 5);

  // Brass latch + three bullet tips stamped on front
  ctx.fillStyle = '#ffe066';
  ctx.fillRect(-2, -4, 4, 4);
  for (const bx of [-6, 0, 6]) {
    ctx.fillRect(bx - 1.3, 1.5, 2.6, 5.5);
  }
  ctx.restore();
}

function drawGrenadeIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  // Spoon lever & pin ring
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.fillStyle = '#dce6d5';
  ctx.fillRect(-4, -14, 8, 5);
  ctx.strokeRect(-4, -14, 8, 5);
  ctx.beginPath();
  ctx.arc(6.5, -11.5, 3, 0, Math.PI * 2);
  ctx.stroke();

  // Segmented grenade body
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(0, 3, 11, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Pineapple segments
  ctx.strokeStyle = '#243326';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-10, 0);
  ctx.lineTo(10, 0);
  ctx.moveTo(-10, 6);
  ctx.lineTo(10, 6);
  ctx.moveTo(0, -9);
  ctx.lineTo(0, 15);
  ctx.stroke();
  ctx.restore();
}

function drawDogPickupIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#d99a4e';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7;

  // Pointy German Shepherd ears
  ctx.beginPath();
  ctx.moveTo(-7, -3);
  ctx.lineTo(-9, -11);
  ctx.lineTo(-2, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(7, -3);
  ctx.lineTo(9, -11);
  ctx.lineTo(2, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.beginPath();
  ctx.ellipse(0, 0, 8.5, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Snout + nose
  ctx.fillStyle = '#4a3525';
  ctx.beginPath();
  ctx.ellipse(0, 4.5, 4.5, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#141816';
  ctx.beginPath();
  ctx.arc(0, 3.5, 2, 0, Math.PI * 2);
  ctx.fill();

  // Eyes
  ctx.fillStyle = '#141816';
  ctx.beginPath();
  ctx.arc(-3.2, -1, 1.3, 0, Math.PI * 2);
  ctx.arc(3.2, -1, 1.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function getPickupMeta(kind: Pickup['kind']): { bg: string; fg: string; symbol: string; label: string; mapColor: string } {
  switch (kind) {
    case 'ammo':
      return { bg: '#f2c12e', fg: '#1d2219', symbol: '▮▮', label: 'AMMO', mapColor: '#ffd43b' };
    case 'grenade':
      return { bg: '#5a7d34', fg: '#f6ffe8', symbol: '◉', label: 'GREN', mapColor: '#9ce04c' };
    case 'medkit':
      return { bg: '#f3f7f4', fg: '#23a64b', symbol: '✚', label: 'MED', mapColor: '#40f077' };
    case 'shield':
      return { bg: '#32b6f5', fg: '#ffffff', symbol: '⛨', label: 'SHIELD', mapColor: '#4ad4ff' };
    case 'max_health':
      return { bg: '#e84359', fg: '#fff1a8', symbol: '♥+', label: 'MAX HP', mapColor: '#ff5d78' };
    case 'auto_aim':
      return { bg: '#9b59f6', fg: '#ffffff', symbol: '◎', label: 'AUTO-AIM', mapColor: '#c38bff' };
    case 'auto_shoot':
      return { bg: '#ff9624', fg: '#1f1912', symbol: '⚡', label: 'AUTO-FIRE', mapColor: '#ffaa33' };
    case 'wingman':
      return { bg: '#2e7cf6', fg: '#ffffff', symbol: '★', label: 'ALLY', mapColor: '#56a6ff' };
    case 'dog':
      return { bg: '#8a5229', fg: '#fff2d6', symbol: 'K9', label: 'K9 DOG', mapColor: '#ffad42' };
    case 'weapon_smg':
      return { bg: '#4e6370', fg: '#ffffff', symbol: 'SMG', label: 'SMG', mapColor: '#ffe066' };
    case 'weapon_assault':
      return { bg: '#61543d', fg: '#ffffff', symbol: 'AR', label: 'RIFLE', mapColor: '#ff9d47' };
    case 'weapon_sniper':
      return { bg: '#2c6678', fg: '#ffffff', symbol: 'SNP', label: 'SNIPER', mapColor: '#6ef0ff' };
    case 'weapon_rocket':
      return { bg: '#8a3228', fg: '#ffffff', symbol: 'RPG', label: 'ROCKET', mapColor: '#ff5a45' };
  }
}

function getActiveWeaponId(player: Player): WeaponId {
  const freeAmmo = player.activePowerup?.kind === 'auto_shoot';
  if (player.activeWeapon !== 'pistol' && (player.weaponAmmo[player.activeWeapon] > 0 || freeAmmo)) {
    return player.activeWeapon;
  }
  return 'pistol';
}

function drawAimSightLine(
  ctx: CanvasRenderingContext2D,
  player: Player,
  obstacles: Obstacle[],
  enemies: Enemy[],
  viewW: number,
  viewH: number,
  cameraZoom: number,
  isAimingManually: boolean
): void {
  const activeWeapon = getActiveWeaponId(player);
  const wCfg = WEAPONS[activeWeapon];
  const dirX = player.facingX;
  const dirY = player.facingY;
  const startDist = 24;
  const screenDiagWorld = Math.hypot(viewW, viewH) / Math.max(0.4, cameraZoom);
  const maxDist = activeWeapon === 'sniper' ? Math.max(wCfg.range, screenDiagWorld) : wCfg.range;

  // Ray-march to clip the sight line cleanly at cover/walls (or enemies)
  let hitDist = maxDist;
  let hitEnemy = false;
  const step = 12;
  for (let d = startDist; d <= maxDist; d += step) {
    const px = player.x + dirX * d;
    const py = player.y + dirY * d;

    let blocked = false;
    for (const obs of obstacles) {
      if (!obs.blocksBullets) continue;
      if (px >= obs.x && px <= obs.x + obs.w && py >= obs.y && py <= obs.y + obs.h) {
        hitDist = d;
        blocked = true;
        break;
      }
    }
    if (blocked) break;

    for (const e of enemies) {
      if (Math.hypot(px - e.x, py - e.y) <= e.radius + 7) {
        hitDist = d;
        hitEnemy = true;
        blocked = true;
        break;
      }
    }
    if (blocked) break;
  }

  // Only show sight line when lined up on an enemy, OR subtle guide while actively turning the Aim Scope!
  if (!hitEnemy && !isAimingManually) return;

  const startX = player.x + dirX * startDist;
  const startY = player.y + dirY * startDist;
  const endX = player.x + dirX * hitDist;
  const endY = player.y + dirY * hitDist;

  const lineColor = hitEnemy
    ? player.activePowerup?.kind === 'auto_aim'
      ? '#c88cff'
      : '#ff5a45'
    : 'rgba(255, 245, 200, 0.45)';

  ctx.save();
  const grad = ctx.createLinearGradient(startX, startY, endX, endY);
  grad.addColorStop(0, hitEnemy ? 'rgba(255, 255, 255, 0.5)' : 'rgba(255, 255, 255, 0.25)');
  grad.addColorStop(0.55, lineColor);
  grad.addColorStop(1, hitEnemy ? lineColor : 'rgba(255, 255, 255, 0.12)');

  ctx.strokeStyle = grad;
  ctx.lineWidth = hitEnemy ? 2.5 : 1.8;
  ctx.setLineDash([8, 6]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(endX, endY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Crisp target lock pip when locked on enemy (or subtle dot at tip while manually aiming)
  ctx.fillStyle = hitEnemy ? lineColor : 'rgba(255, 245, 200, 0.5)';
  ctx.globalAlpha = hitEnemy ? 0.94 : 0.55;
  ctx.beginPath();
  ctx.arc(endX, endY, hitEnemy ? 4.8 : 2.8, 0, Math.PI * 2);
  ctx.fill();
  if (hitEnemy) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(endX, endY, 9, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPlayer(
  ctx: CanvasRenderingContext2D,
  player: Player,
  soldierClass: SoldierClassId,
  time: number
): void {
  const cls = SOLDIER_CLASSES[soldierClass];
  const angle = Math.atan2(player.facingY, player.facingX);
  const activeWeapon = getActiveWeaponId(player);

  ctx.save();
  ctx.translate(player.x, player.y);

  // Active Power-Up: Solid Decreasing Pie-Chart Circle around the soldier!
  if (player.activePowerup && player.activePowerup.remaining > 0) {
    const meta = POWERUP_META[player.activePowerup.kind];
    const ratio = Math.max(0, Math.min(1, player.activePowerup.remaining / player.activePowerup.duration));
    const pieR = player.radius + 14;
    const lowTime = player.activePowerup.remaining < 2.5;
    const blinkAlpha = lowTime ? 0.62 + 0.38 * Math.sin(time * 22) : 1;

    ctx.save();
    ctx.globalAlpha = blinkAlpha;

    // Subtle dark base track so remaining pie slice reads cleanly
    ctx.fillStyle = 'rgba(12, 18, 15, 0.24)';
    ctx.beginPath();
    ctx.arc(0, 0, pieR, 0, Math.PI * 2);
    ctx.fill();

    // Solid decreasing pie-chart wedge (clockwise from 12 o'clock)
    const startA = -Math.PI / 2;
    const endA = startA + Math.PI * 2 * ratio;
    ctx.fillStyle = meta.fillRgba;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, pieR, startA, endA, false);
    ctx.closePath();
    ctx.fill();

    // Crisp outer colored border along the active pie edge
    ctx.strokeStyle = meta.color;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, pieR, startA, endA, false);
    ctx.stroke();

    // Faint remaining ring outline
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, pieR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Hit blink
  if (player.invulnTimer > 0 && Math.floor(time * 20) % 2 === 0) {
    ctx.globalAlpha = 0.6;
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 16, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.rotate(angle);

  // Animated boots
  const stride = Math.sin(player.walkPhase * 12) * 5;
  ctx.fillStyle = '#2a2d28';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  roundRect(ctx, -6 + stride, -12, 10, 7, 3);
  ctx.fill();
  ctx.stroke();
  roundRect(ctx, -6 - stride, 5, 10, 7, 3);
  ctx.fill();
  ctx.stroke();

  // Torso / Shoulders
  const bodyScale = soldierClass === 'grunt' ? 1.15 : soldierClass === 'medic' ? 0.94 : 1;
  ctx.fillStyle = cls.color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(-1, 0, 11 * bodyScale, 15 * bodyScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Backpack
  ctx.fillStyle = '#3c4a35';
  roundRect(ctx, -15 * bodyScale, -8, 8, 16, 3);
  ctx.fill();
  ctx.stroke();

  // Weapon silhouette
  drawWeaponShape(ctx, activeWeapon);

  // Muzzle flash
  if (player.muzzleFlashTimer > 0) {
    const gunTip = activeWeapon === 'sniper' ? 32 : activeWeapon === 'rocket' ? 28 : 24;
    ctx.fillStyle = '#fff176';
    ctx.beginPath();
    ctx.moveTo(gunTip, 4);
    ctx.lineTo(gunTip + 14, -2);
    ctx.lineTo(gunTip + 9, 4);
    ctx.lineTo(gunTip + 16, 10);
    ctx.lineTo(gunTip, 7);
    ctx.closePath();
    ctx.fill();
  }

  // Head + Class Headgear
  ctx.fillStyle = '#f2c29b';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(1, 0, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (soldierClass === 'commando') {
    // Classic red headband!
    ctx.fillStyle = '#2e241b';
    ctx.beginPath();
    ctx.arc(0, 0, 9.2, Math.PI * 0.45, Math.PI * 1.55);
    ctx.fill();
    ctx.fillStyle = cls.accentColor;
    ctx.fillRect(-5, -9, 7, 18);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-5, -9, 7, 18);
  } else if (soldierClass === 'grunt') {
    // Heavy steel helmet with gold stripe
    ctx.fillStyle = '#3d5432';
    ctx.beginPath();
    ctx.arc(-0.5, 0, 10.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = cls.accentColor;
    ctx.fillRect(-5, -2.5, 10, 5);
  } else {
    // Medic white helmet with green cross
    ctx.fillStyle = '#f3f7f4';
    ctx.beginPath();
    ctx.arc(-0.5, 0, 9.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#25a84d';
    ctx.fillRect(-2, -5.5, 4, 11);
    ctx.fillRect(-5.5, -2, 11, 4);
  }

  ctx.restore(); // end rotated soldier body

  // Player overhead health bar (non-rotated, always visible above soldier!)
  const hpRatio = Math.max(0, Math.min(1, player.hp / player.maxHp));
  const hpColor = hpRatio > 0.4 ? '#3de06b' : hpRatio > 0.2 ? '#f7b933' : '#f0433a';
  const barY = player.activePowerup ? -34 : -26;
  ctx.globalAlpha = 1;
  drawUnitHpBar(ctx, 0, barY, 36, hpRatio, hpColor);

  ctx.restore();
}

function drawWeaponShape(ctx: CanvasRenderingContext2D, weapon: WeaponId): void {
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  if (weapon === 'pistol') {
    ctx.fillStyle = '#4c545b';
    roundRect(ctx, 6, 3, 13, 5, 2);
    ctx.fill();
    ctx.stroke();
  } else if (weapon === 'smg') {
    ctx.fillStyle = '#3a4249';
    roundRect(ctx, 4, 2, 18, 6, 2);
    ctx.fill();
    ctx.stroke();
  } else if (weapon === 'assault') {
    ctx.fillStyle = '#2f373e';
    roundRect(ctx, 2, 2, 23, 6, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7e552c';
    ctx.fillRect(2, 3, 6, 4);
  } else if (weapon === 'sniper') {
    ctx.fillStyle = '#2d3b42';
    roundRect(ctx, 1, 2.5, 31, 4.5, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#4ad4ff';
    ctx.fillRect(10, 1, 8, 3);
  } else if (weapon === 'rocket') {
    ctx.fillStyle = '#4c5c3b';
    roundRect(ctx, -4, 1, 31, 9, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e83e2c';
    ctx.fillRect(22, 2, 5, 7);
  }
  ctx.restore();
}

function drawWingman(ctx: CanvasRenderingContext2D, w: Wingman): void {
  const angle = Math.atan2(w.facingY, w.facingX);
  ctx.save();
  ctx.translate(w.x, w.y);

  ctx.fillStyle = 'rgba(0,0,0,0.24)';
  ctx.beginPath();
  ctx.ellipse(0, 11, 13, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.rotate(angle);
  ctx.fillStyle = '#2b67c7';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(-1, 0, 10, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  drawWeaponShape(ctx, 'smg');
  if (w.muzzleFlashTimer > 0) {
    ctx.fillStyle = '#fff176';
    ctx.beginPath();
    ctx.arc(24, 5, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#53a2ff';
  ctx.beginPath();
  ctx.arc(0, 0, 8.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Mini HP bar
  drawUnitHpBar(ctx, 0, -23, 28, w.hp / w.maxHp, '#56b4ff');
  ctx.restore();
}

function drawDog(ctx: CanvasRenderingContext2D, d: DogAlly, time: number): void {
  const angle = Math.atan2(d.facingY, d.facingX);
  const wag = Math.sin(time * 16 + d.walkPhase * 8) * 0.4;
  const lunge = d.biteAnimTimer > 0 ? 5 : 0;

  ctx.save();
  ctx.translate(d.x, d.y);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 9, 13, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.rotate(angle);
  ctx.translate(lunge, 0);

  // Wagging tail
  ctx.save();
  ctx.translate(-12, 0);
  ctx.rotate(wag);
  ctx.strokeStyle = '#4a311e';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-9, 0);
  ctx.stroke();
  ctx.restore();

  // Running paws
  const stride = Math.sin(d.walkPhase * 15) * 4;
  ctx.fillStyle = '#c98e49';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(6 + stride, -7, 3.2, 0, Math.PI * 2);
  ctx.arc(6 - stride, 7, 3.2, 0, Math.PI * 2);
  ctx.arc(-7 - stride, -6.5, 3, 0, Math.PI * 2);
  ctx.arc(-7 + stride, 6.5, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Muscular K9 body + dark German Shepherd saddle
  ctx.fillStyle = '#d99a4e';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(-1, 0, 12, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#4f3523';
  ctx.beginPath();
  ctx.ellipse(-2, 0, 7.5, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Red tactical collar
  ctx.strokeStyle = '#e83e2c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(6, -5.5);
  ctx.lineTo(6, 5.5);
  ctx.stroke();

  // Head & snout
  ctx.fillStyle = '#d99a4e';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(11, 0, 6.5, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Dark muzzle
  ctx.fillStyle = '#3b281b';
  ctx.beginPath();
  ctx.ellipse(16, 0, 3.6, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Pointy ears
  ctx.fillStyle = '#4f3523';
  ctx.beginPath();
  ctx.moveTo(8, -4);
  ctx.lineTo(5, -9);
  ctx.lineTo(12, -5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(8, 4);
  ctx.lineTo(5, 9);
  ctx.lineTo(12, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();

  if (d.hp < d.maxHp) {
    drawUnitHpBar(ctx, 0, -18, 24, d.hp / d.maxHp, '#ffad42');
  }
  ctx.restore();
}

function drawHostage(ctx: CanvasRenderingContext2D, h: Hostage, time: number): void {
  const pulse = 0.5 + 0.5 * Math.sin(time * 6);
  ctx.save();
  ctx.translate(h.x, h.y);

  if (!h.freed) {
    ctx.strokeStyle = `rgba(62, 240, 122, ${0.45 + pulse * 0.5})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 24 + pulse * 5, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 11, 12, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Bright yellow/orange vest
  ctx.fillStyle = '#f5a623';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 10, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f2c29b';
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.font = '900 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  const label = h.freed ? 'FOLLOWING' : 'RESCUE!';
  ctx.strokeText(label, 0, -20);
  ctx.fillStyle = h.freed ? '#7dffaa' : '#ffe45e';
  ctx.fillText(label, 0, -20);

  ctx.restore();
}

function drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, time: number): void {
  ctx.save();
  ctx.translate(e.x, e.y);

  if (e.kind === 'boss_tank') {
    drawBossTank(ctx, e);
    ctx.restore();
    return;
  }

  if (e.kind === 'siege_tank') {
    ctx.save();
    ctx.scale(0.76, 0.76);
    drawBossTank(ctx, e);
    ctx.restore();
    if (e.hp < e.maxHp) {
      drawUnitHpBar(ctx, 0, -38, 52, e.hp / e.maxHp, '#ff5349');
    }
    ctx.restore();
    return;
  }

  if (e.kind === 'turret') {
    // Fortified bunker turret
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.arc(4, 6, e.radius + 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = e.hitFlashTimer > 0 ? '#ffffff' : '#657078';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.rotate(e.turretAngle);
    ctx.fillStyle = '#3c434a';
    roundRect(ctx, 2, -8, 28, 6, 2);
    ctx.fill();
    ctx.stroke();
    roundRect(ctx, 2, 2, 28, 6, 2);
    ctx.fill();
    ctx.stroke();

    if (e.muzzleFlashTimer > 0) {
      ctx.fillStyle = '#ffdf6b';
      ctx.beginPath();
      ctx.arc(33, -5, 6, 0, Math.PI * 2);
      ctx.arc(33, 5, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#c9382e';
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    if (e.hp < e.maxHp) {
      drawUnitHpBar(ctx, 0, -e.radius - 12, 42, e.hp / e.maxHp, '#ff5349');
    }
    ctx.restore();
    return;
  }

  // Infantry enemy (rifleman / grenadier)
  const angle = Math.atan2(e.facingY, e.facingX);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 11, 14, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.rotate(angle);

  const stride = Math.sin(e.walkPhase * 11 + time * 0.1) * 4;
  ctx.fillStyle = '#25292d';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.fillRect(-5 + stride, -11, 9, 6);
  ctx.fillRect(-5 - stride, 5, 9, 6);

  ctx.fillStyle = e.hitFlashTimer > 0 ? '#ffffff' : e.kind === 'grenadier' ? '#7a352e' : '#4f5d66';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(-1, 0, 10, 13.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Enemy weapon
  ctx.fillStyle = '#292f34';
  roundRect(ctx, 4, 2, 19, 5, 2);
  ctx.fill();
  ctx.stroke();

  if (e.muzzleFlashTimer > 0) {
    ctx.fillStyle = '#ffcf56';
    ctx.beginPath();
    ctx.arc(26, 4.5, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Helmet
  ctx.fillStyle = e.kind === 'grenadier' ? '#d13e2f' : '#697780';
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Red stripe on enemy helmet
  ctx.fillStyle = '#ef3c2d';
  ctx.fillRect(-6, -2, 8, 4);
  ctx.restore();

  if (e.hp < e.maxHp) {
    drawUnitHpBar(ctx, 0, -23, 28, e.hp / e.maxHp, '#ff5349');
  }

  ctx.restore();
}

function drawBossTank(ctx: CanvasRenderingContext2D, e: Enemy): void {
  const hullAngle = Math.atan2(e.facingY, e.facingX);
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  roundRect(ctx, -48, -36, 102, 80, 14);
  ctx.fill();

  ctx.save();
  ctx.rotate(hullAngle);
  // Treads
  ctx.fillStyle = '#2a2f34';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  roundRect(ctx, -48, -40, 96, 18, 6);
  ctx.fill();
  ctx.stroke();
  roundRect(ctx, -48, 22, 96, 18, 6);
  ctx.fill();
  ctx.stroke();

  // Armored chassis
  ctx.fillStyle = e.hitFlashTimer > 0 ? '#ffffff' : '#4a545d';
  roundRect(ctx, -42, -28, 84, 56, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#d63b2f';
  ctx.fillRect(-26, -24, 12, 48);
  ctx.restore();

  // Rotating turret + heavy cannon
  ctx.save();
  ctx.rotate(e.turretAngle);
  ctx.fillStyle = '#333b42';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  roundRect(ctx, 8, -7, 52, 14, 4);
  ctx.fill();
  ctx.stroke();

  if (e.muzzleFlashTimer > 0) {
    ctx.fillStyle = '#ffe566';
    ctx.beginPath();
    ctx.arc(64, 0, 12, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = e.hitFlashTimer > 0 ? '#ffffff' : '#636f7a';
  roundRect(ctx, -22, -20, 44, 40, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#e53e31';
  ctx.beginPath();
  ctx.arc(-2, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawUnitHpBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  ratio: number,
  color: string
): void {
  const clamped = Math.max(0, Math.min(1, ratio));
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, 6);
  ctx.fillStyle = color;
  ctx.fillRect(x - w / 2, y, w * clamped, 4);
}

function drawLockOnReticle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, time: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 2.5);
  ctx.strokeStyle = '#c88cff';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(r - 4, 0);
    ctx.lineTo(r + 6, 0);
    ctx.stroke();
  }
  ctx.restore();
}

function drawGrenadeCookPreview(
  ctx: CanvasRenderingContext2D,
  player: Player,
  cook: GrenadeCookState,
  time: number
): void {
  const startX = player.x;
  const startY = player.y;
  const targetX = startX + player.facingX * cook.throwDistance;
  const targetY = startY + player.facingY * cook.throwDistance;
  const fuseRatio = cook.fuseRemaining / GRENADE_CONFIG.maxCookTime;
  const urgent = fuseRatio < 0.35;
  const arcColor = urgent ? '#ff4433' : fuseRatio < 0.65 ? '#ff9624' : '#ffe066';

  ctx.save();
  // Dotted parabolic flight-path arc (just like mockup option 2!)
  const dots = 16;
  for (let i = 1; i <= dots; i++) {
    const t = i / dots;
    const px = startX + (targetX - startX) * t;
    const py = startY + (targetY - startY) * t - Math.sin(t * Math.PI) * 78;
    ctx.fillStyle = arcColor;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(px, py, i === dots ? 5.5 : 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Glowing target landing ring & blast radius preview
  const pulse = 1 + Math.sin(time * (urgent ? 22 : 10)) * 0.06;
  ctx.fillStyle = urgent ? 'rgba(255, 68, 51, 0.22)' : 'rgba(255, 166, 36, 0.18)';
  ctx.beginPath();
  ctx.arc(targetX, targetY, GRENADE_CONFIG.blastRadius * 0.55 * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = arcColor;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(targetX, targetY, 22 * pulse, 0, Math.PI * 2);
  ctx.stroke();

  // Outer dashed blast perimeter
  ctx.setLineDash([7, 7]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(targetX, targetY, GRENADE_CONFIG.blastRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawBullet(ctx: CanvasRenderingContext2D, b: Bullet): void {
  const angle = Math.atan2(b.vy, b.vx);
  const rangeLeftRatio = Math.max(0, 1 - b.traveled / b.maxRange);
  ctx.save();
  if (rangeLeftRatio < 0.14) {
    ctx.globalAlpha = Math.max(0.15, rangeLeftRatio / 0.14);
  }
  ctx.translate(b.x, b.y);
  ctx.rotate(angle);

  if (b.weaponId === 'rocket') {
    ctx.fillStyle = '#e83e2c';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    roundRect(ctx, -10, -4.5, 20, 9, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffdf5e';
    ctx.beginPath();
    ctx.moveTo(-10, -3);
    ctx.lineTo(-19, 0);
    ctx.lineTo(-10, 3);
    ctx.closePath();
    ctx.fill();
  } else if (b.weaponId === 'sniper') {
    ctx.strokeStyle = '#6cf2ff';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.lineTo(8, 0);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(6, 0, 3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Crisp vector tracer streak
    ctx.strokeStyle = b.fromPlayer ? b.color : '#ff694a';
    ctx.lineWidth = b.fromPlayer ? 4 : 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(5, 0);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(4, 0, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawGrenade(ctx: CanvasRenderingContext2D, g: Grenade, time: number): void {
  ctx.save();
  // Landing warning ring (red for enemy grenades, orange for player)
  const ringColor = g.fromPlayer ? 'rgba(255, 168, 38, 0.7)' : 'rgba(255, 58, 48, 0.85)';
  const fillCol = g.fromPlayer ? 'rgba(255, 168, 38, 0.14)' : 'rgba(255, 58, 48, 0.2)';
  ctx.fillStyle = fillCol;
  ctx.beginPath();
  ctx.arc(g.targetX, g.targetY, g.blastRadius * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.arc(g.targetX, g.targetY, g.blastRadius * 0.45, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Shadow on ground
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(g.x, g.y + 4, 7, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Grenade body raised by height
  const blink = g.fuseRemaining < 0.35 && Math.floor(time * 24) % 2 === 0;
  ctx.fillStyle = blink ? '#ff4433' : '#4f6b36';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(g.x, g.y - g.height, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#d9b54a';
  ctx.fillRect(g.x - 2.5, g.y - g.height - 10, 5, 4);
  ctx.restore();
}

function drawExplosion(ctx: CanvasRenderingContext2D, ex: Explosion): void {
  const t = ex.elapsed / ex.duration;
  const r = ex.radius * (0.3 + 0.85 * Math.sin(Math.min(1, t) * Math.PI * 0.65));
  const alpha = Math.max(0, 1 - t * t);

  ctx.save();
  ctx.globalAlpha = alpha;

  // Outer shockwave ring
  ctx.strokeStyle = '#fff0a8';
  ctx.lineWidth = 4 * (1 - t);
  ctx.beginPath();
  ctx.arc(ex.x, ex.y, r * 1.05, 0, Math.PI * 2);
  ctx.stroke();

  // Cel-shaded comic cloud puffs
  const puffs = 6;
  for (let i = 0; i < puffs; i++) {
    const a = (i / puffs) * Math.PI * 2 + 0.4;
    const px = ex.x + Math.cos(a) * r * 0.4;
    const py = ex.y + Math.sin(a) * r * 0.4;
    ctx.fillStyle = ex.color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(px, py, r * 0.46, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Hot white-yellow core
  ctx.fillStyle = '#fff59d';
  ctx.beginPath();
  ctx.arc(ex.x, ex.y, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParticle(ctx: CanvasRenderingContext2D, pt: Particle): void {
  ctx.save();
  ctx.globalAlpha = Math.max(0, pt.alpha * (pt.life / pt.maxLife));
  ctx.fillStyle = pt.color;
  ctx.beginPath();
  ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
  ctx.fill();
  if (pt.outline) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

function drawFloatingText(ctx: CanvasRenderingContext2D, ft: FloatingText): void {
  const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.5);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '900 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = INK;
  ctx.strokeText(ft.text, ft.x, ft.y);
  ctx.fillStyle = ft.color;
  ctx.fillText(ft.text, ft.x, ft.y);
  ctx.restore();
}

function drawBossBarIfActive(ctx: CanvasRenderingContext2D, viewW: number, enemies: Enemy[]): void {
  const boss = enemies.find((e) => e.kind === 'boss_tank');
  if (!boss) return;
  const barW = Math.min(300, viewW * 0.42);
  const x = (viewW - barW) / 2;
  const y = 14;

  ctx.save();
  ctx.fillStyle = 'rgba(18, 25, 22, 0.8)';
  ctx.strokeStyle = '#ff5847';
  ctx.lineWidth = 2;
  roundRect(ctx, x - 8, y - 4, barW + 16, 36, 9);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffd5cf';
  ctx.font = '900 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('IRONCLAD COMMAND TANK', viewW / 2, y + 10);

  ctx.fillStyle = '#2d1c1c';
  roundRect(ctx, x, y + 16, barW, 11, 5);
  ctx.fill();
  ctx.fillStyle = '#ef3e32';
  roundRect(ctx, x, y + 16, barW * Math.max(0, boss.hp / boss.maxHp), 11, 5);
  ctx.fill();
  ctx.restore();
}

function drawTopLeftHud(ctx: CanvasRenderingContext2D, viewW: number, state: RenderState): void {
  const compact = viewW < 620;
  const pad = compact ? 10 : 14;
  const panelW = compact ? 186 : 228;
  const panelH = compact ? 68 : 74;

  ctx.save();
  // Translucent tactical top-left box (compact now that health bar is over the soldier's head!)
  ctx.fillStyle = 'rgba(18, 26, 23, 0.72)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 2;
  roundRect(ctx, pad, pad, panelW, panelH, 11);
  ctx.fill();
  ctx.stroke();

  // Active Weapon + Ammo + Grenades row
  const activeWeaponId = state.player.activeWeapon;
  const wCfg = WEAPONS[activeWeaponId];
  const ammoText =
    activeWeaponId === 'pistol'
      ? '∞'
      : state.player.activePowerup?.kind === 'auto_shoot'
        ? 'FREE'
        : `${state.player.weaponAmmo[activeWeaponId]}`;

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = wCfg.color;
  ctx.font = `900 ${compact ? 12 : 13}px system-ui, sans-serif`;
  ctx.fillText(`${wCfg.shortName}: ${ammoText}`, pad + 11, pad + 18);

  ctx.fillStyle = '#d7f2a7';
  ctx.textAlign = 'right';
  ctx.fillText(`GREN: ${state.player.grenades}`, pad + panelW - 11, pad + 18);

  // Score & High Score row
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe169';
  ctx.font = `800 ${compact ? 11 : 12}px system-ui, sans-serif`;
  ctx.fillText(`SCORE ${state.score.toLocaleString()}`, pad + 11, pad + 38);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#a7c2b7';
  ctx.font = '700 10.5px system-ui, sans-serif';
  ctx.fillText(`HI ${state.highScore.toLocaleString()}`, pad + panelW - 11, pad + 38);

  // Mission objective pill inside bottom of panel
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9ef5be';
  ctx.font = '800 10.5px system-ui, sans-serif';
  ctx.fillText(state.objectiveBanner, pad + 11, pad + 56);

  // Quick icon buttons right next to top-left panel: Fullscreen, Mute, Pause
  const btnSize = compact ? 32 : 36;
  const btnGap = 7;
  const startBtnX = pad + panelW + 8;
  const btns: HudButtonRect[] = [
    { id: 'fullscreen', x: startBtnX, y: pad, w: btnSize, h: btnSize },
    { id: 'mute', x: startBtnX, y: pad + btnSize + btnGap, w: btnSize, h: btnSize },
    { id: 'pause', x: startBtnX + btnSize + btnGap, y: pad, w: btnSize, h: btnSize }
  ];
  // If narrow portrait screen, stack buttons neatly below the top-left HUD panel so they don't hit the minimap!
  if (compact) {
    btns[0] = { id: 'fullscreen', x: pad, y: pad + panelH + 8, w: btnSize, h: btnSize };
    btns[1] = { id: 'mute', x: pad + btnSize + btnGap, y: pad + panelH + 8, w: btnSize, h: btnSize };
    btns[2] = { id: 'pause', x: pad + (btnSize + btnGap) * 2, y: pad + panelH + 8, w: btnSize, h: btnSize };
  }
  state.input.hudButtons = btns;

  for (const b of btns) {
    ctx.fillStyle = 'rgba(18, 26, 23, 0.72)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.lineWidth = 2;
    roundRect(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    if (b.id === 'fullscreen') {
      const s = 6;
      if (!state.isFullscreen) {
        drawCornerBrackets(ctx, cx, cy, s, 4);
      } else {
        drawCornerBrackets(ctx, cx, cy, s - 2, -4);
      }
    } else if (b.id === 'mute') {
      ctx.font = '800 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(state.isMuted ? '✕' : '♪', cx, cy + 1);
    } else {
      // Crisp Settings Cog (⚙) icon!
      drawSettingsCogIcon(ctx, cx, cy, 8.5);
    }
  }

  // Active timed power-up pill (single active slot) + squad indicator
  let pillY = compact ? pad + panelH + btnSize + 18 : pad + panelH + 10;
  if (state.player.activePowerup && state.player.activePowerup.remaining > 0) {
    const meta = POWERUP_META[state.player.activePowerup.kind];
    drawPowerupPill(
      ctx,
      pad,
      pillY,
      `${meta.symbol} ${meta.name} ${state.player.activePowerup.remaining.toFixed(1)}s`,
      meta.color
    );
    pillY += 24;
  }
  if (state.wingmen.length > 0) {
    drawPowerupPill(ctx, pad, pillY, `★ SQUAD ALLIES: ${state.wingmen.length}`, '#2e7cf6');
    pillY += 24;
  }
  if (state.dogs.length > 0) {
    drawPowerupPill(ctx, pad, pillY, `K9 WAR DOG ACTIVE`, '#ffad42');
  }

  ctx.restore();
}

function drawPowerupPill(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, color: string): void {
  ctx.save();
  ctx.fillStyle = 'rgba(18, 26, 23, 0.78)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, 146, 20, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 10.5px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + 9, y + 10.5);
  ctx.restore();
}

function drawCornerBrackets(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  arm: number
): void {
  const dirs = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1]
  ];
  for (const [dx, dy] of dirs) {
    const x = cx + dx * r;
    const y = cy + dy * r;
    ctx.beginPath();
    ctx.moveTo(x, y - dy * arm);
    ctx.lineTo(x, y);
    ctx.lineTo(x - dx * arm, y);
    ctx.stroke();
  }
}

function drawTopRightMinimap(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  state: RenderState
): void {
  const compact = Math.min(viewW, viewH) < 560;
  const mapW = compact ? 116 : 154;
  const mapH = Math.round(mapW * (state.level.height / state.level.width));
  const pad = compact ? 10 : 14;
  const x = viewW - mapW - pad;
  const y = pad;

  const sx = mapW / state.level.width;
  const sy = mapH / state.level.height;

  ctx.save();
  // Translucent dark radar panel
  ctx.fillStyle = 'rgba(15, 24, 21, 0.74)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, mapW, mapH, 10);
  ctx.fill();
  ctx.stroke();

  // Clip inside radar
  ctx.save();
  roundRect(ctx, x + 2, y + 2, mapW - 4, mapH - 4, 8);
  ctx.clip();

  // Subtle radar grid
  ctx.strokeStyle = 'rgba(120, 220, 170, 0.12)';
  ctx.lineWidth = 1;
  for (let gx = x + 24; gx < x + mapW; gx += 24) {
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx, y + mapH);
    ctx.stroke();
  }
  for (let gy = y + 24; gy < y + mapH; gy += 24) {
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x + mapW, gy);
    ctx.stroke();
  }

  // Terrain silhouettes (water, buildings, rocks)
  for (const obs of state.obstacles) {
    if (obs.kind === 'water') {
      ctx.fillStyle = 'rgba(38, 195, 220, 0.42)';
      ctx.fillRect(x + obs.x * sx, y + obs.y * sy, Math.max(2, obs.w * sx), Math.max(2, obs.h * sy));
    } else if (obs.kind === 'bridge') {
      ctx.fillStyle = 'rgba(204, 148, 84, 0.8)';
      ctx.fillRect(x + obs.x * sx, y + obs.y * sy, Math.max(3, obs.w * sx), Math.max(3, obs.h * sy));
    } else if (obs.kind === 'building' || obs.kind === 'rock' || obs.kind === 'wall') {
      ctx.fillStyle = obs.kind === 'wall' ? 'rgba(215, 228, 232, 0.55)' : 'rgba(180, 195, 190, 0.25)';
      ctx.fillRect(x + obs.x * sx, y + obs.y * sy, Math.max(2, obs.w * sx), Math.max(2, obs.h * sy));
    } else if (obs.kind === 'car' || obs.kind === 'lorry') {
      ctx.fillStyle = 'rgba(215, 180, 120, 0.45)';
      ctx.fillRect(x + obs.x * sx, y + obs.y * sy, Math.max(3, obs.w * sx), Math.max(2, obs.h * sy));
    }
  }

  // Pickups on minimap (ammo resupply in yellow, medkits in green, weapons/powerups as distinct blips)
  for (const p of state.pickups) {
    const px = x + p.x * sx;
    const py = y + p.y * sy;
    if (p.kind === 'ammo') {
      ctx.fillStyle = '#ffd43b';
      ctx.fillRect(px - 2.5, py - 2.5, 5, 5);
    } else if (p.kind === 'medkit') {
      ctx.fillStyle = '#ff4a4a';
      ctx.fillRect(px - 3, py - 1, 6, 2);
      ctx.fillRect(px - 1, py - 3, 2, 6);
    } else {
      const meta = getPickupMeta(p.kind);
      ctx.fillStyle = meta.mapColor;
      ctx.beginPath();
      ctx.arc(px, py, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Objectives (Hostage / Extraction / Hilltop Flag)
  const pulse = 0.6 + 0.4 * Math.sin(state.time * 6);
  if (state.level.flagPosition) {
    const fx = x + state.level.flagPosition.x * sx;
    const fy = y + state.level.flagPosition.y * sy;
    ctx.strokeStyle = `rgba(255, 212, 71, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(fx, fy, 6.5, 0, Math.PI * 2);
    ctx.stroke();
    drawMiniStar(ctx, fx, fy, 4.8, '#ffd447');
  }
  if (state.hostage && !state.hostage.freed) {
    drawMiniStar(ctx, x + state.hostage.x * sx, y + state.hostage.y * sy, 5.5, '#46ff87');
  }
  if (state.extractionZone && (state.hostage?.freed ?? false)) {
    ctx.strokeStyle = `rgba(70, 255, 135, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x + state.extractionZone.x * sx, y + state.extractionZone.y * sy, 6.5, 0, Math.PI * 2);
    ctx.stroke();
    drawMiniStar(ctx, x + state.extractionZone.x * sx, y + state.extractionZone.y * sy, 4.5, '#46ff87');
  }

  // Enemies: RED DOTS (larger pulsing dot for turrets & tanks!)
  for (const e of state.enemies) {
    const ex = x + e.x * sx;
    const ey = y + e.y * sy;
    ctx.fillStyle = e.kind === 'boss_tank' || e.kind === 'siege_tank' ? '#ff2b2b' : '#ff4038';
    const r =
      e.kind === 'boss_tank'
        ? 5 + pulse * 1.5
        : e.kind === 'siege_tank'
          ? 4.2 + pulse
          : e.kind === 'turret'
            ? 3.5
            : 2.6;
    ctx.beginPath();
    ctx.arc(ex, ey, r, 0, Math.PI * 2);
    ctx.fill();
    if (e.kind === 'boss_tank' || e.kind === 'siege_tank') {
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }

  // Wingmen: cyan dots; K9 dogs: amber dots
  for (const w of state.wingmen) {
    ctx.fillStyle = '#5cb8ff';
    ctx.beginPath();
    ctx.arc(x + w.x * sx, y + w.y * sy, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const d of state.dogs) {
    ctx.fillStyle = '#ffad42';
    ctx.beginPath();
    ctx.arc(x + d.x * sx, y + d.y * sy, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Player directional arrow
  const plX = x + state.player.x * sx;
  const plY = y + state.player.y * sy;
  const pAngle = Math.atan2(state.player.facingY, state.player.facingX);
  ctx.save();
  ctx.translate(plX, plY);
  ctx.rotate(pAngle);
  ctx.fillStyle = '#5eff7d';
  ctx.strokeStyle = '#0e1a12';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, -4);
  ctx.lineTo(-2, 0);
  ctx.lineTo(-4, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore(); // end clip
  ctx.restore();
}

function drawMiniStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawTouchControls(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  state: RenderState
): void {
  const layout = state.input.getTouchLayout(viewW, viewH);
  const joy = state.input.getJoystickVisualState(layout);
  const aim = state.input.getAimVisualState(layout);
  const grenActive = state.input.isGrenadeButtonPressed();

  ctx.save();

  // ---- MOVEMENT VIRTUAL JOYSTICK (Default Bottom-Right, Semi-Transparent) ----
  ctx.globalAlpha = joy.active ? 0.68 : 0.44;
  ctx.fillStyle = 'rgba(20, 30, 26, 0.55)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(joy.baseX, joy.baseY, layout.joyRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 4 cardinal pips inside movement joystick base
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  const arrowDist = layout.joyRadius - 12;
  const dirs = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0]
  ];
  for (const [dx, dy] of dirs) {
    ctx.beginPath();
    ctx.arc(joy.baseX + dx * arrowDist, joy.baseY + dy * arrowDist, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Movement thumb knob
  ctx.fillStyle = 'rgba(235, 245, 238, 0.78)';
  ctx.strokeStyle = 'rgba(25, 34, 28, 0.8)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(joy.knobX, joy.knobY, layout.joyKnobRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // ---- AIM SCOPE / TARGET ROTATION STICK (Default Bottom-Left, Semi-Transparent) ----
  ctx.globalAlpha = aim.active ? 0.8 : 0.48;
  ctx.fillStyle = aim.active ? 'rgba(255, 92, 68, 0.34)' : 'rgba(20, 30, 26, 0.56)';
  ctx.strokeStyle = aim.active ? '#ff7c68' : 'rgba(255, 255, 255, 0.86)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(aim.baseX, aim.baseY, layout.aimRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Subtle compass tick marks on Aim Scope ring
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = 2;
  for (const [dx, dy] of dirs) {
    ctx.beginPath();
    ctx.moveTo(aim.baseX + dx * (layout.aimRadius - 9), aim.baseY + dy * (layout.aimRadius - 9));
    ctx.lineTo(aim.baseX + dx * (layout.aimRadius - 2), aim.baseY + dy * (layout.aimRadius - 2));
    ctx.stroke();
  }

  // Movable Scope Sight / Target Crosshair Knob!
  drawScopeTargetIcon(ctx, aim.knobX, aim.knobY, layout.aimKnobRadius, aim.active);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AIM', aim.baseX, aim.baseY + layout.aimRadius - 9);

  // ---- CURRENT WEAPON CYCLE BUTTON (Above Aim Scope, Cycles Through Owned Guns!) ----
  const activeWeaponId = state.player.activeWeapon;
  const wCfg = WEAPONS[activeWeaponId];
  const flash = state.input.getWeaponButtonFlash();
  const canCycle = state.player.ownedWeapons.length > 1;
  ctx.globalAlpha = flash > 0 ? 0.86 : 0.54;
  ctx.fillStyle = flash > 0 ? 'rgba(255, 212, 71, 0.5)' : 'rgba(20, 30, 26, 0.62)';
  ctx.strokeStyle = canCycle ? '#ffd447' : 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(layout.weaponX, layout.weaponY, layout.weaponRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  drawShootButtonWeaponIcon(
    ctx,
    layout.weaponX,
    layout.weaponY - 3,
    activeWeaponId,
    (layout.weaponRadius / 34) * 0.84
  );

  const ammoBadge =
    activeWeaponId === 'pistol'
      ? '∞'
      : state.player.activePowerup?.kind === 'auto_shoot'
        ? 'FREE'
        : `${state.player.weaponAmmo[activeWeaponId]}`;
  ctx.fillStyle = wCfg.color;
  ctx.font = '800 8.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${wCfg.shortName} ${ammoBadge}`, layout.weaponX, layout.weaponY + layout.weaponRadius - 8);

  // Small weapon count / loop badge on corner if carrying multiple guns
  if (canCycle) {
    const bx = layout.weaponX + layout.weaponRadius * 0.72;
    const by = layout.weaponY - layout.weaponRadius * 0.72;
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = '#ffd447';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(bx, by, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#151d18';
    ctx.font = '900 10px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(`↻${state.player.ownedWeapons.length}`, bx, by + 0.5);
  }

  // ---- GRENADE BUTTON (Default Bottom-Left next to Aim Scope, Semi-Transparent) ----
  const hasGrenades = state.player.grenades > 0;
  ctx.globalAlpha = !hasGrenades ? 0.22 : grenActive ? 0.82 : 0.46;
  ctx.fillStyle = state.cookState.cooking ? 'rgba(242, 102, 42, 0.64)' : 'rgba(20, 30, 26, 0.56)';
  ctx.strokeStyle = state.cookState.cooking ? '#ffd452' : 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(layout.grenadeX, layout.grenadeY, layout.grenadeRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cooking progress ring around Grenade button
  if (state.cookState.cooking && hasGrenades) {
    const ratio = state.cookState.fuseRemaining / GRENADE_CONFIG.maxCookTime;
    ctx.strokeStyle = ratio < 0.35 ? '#ff3b30' : '#ffe066';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(
      layout.grenadeX,
      layout.grenadeY,
      layout.grenadeRadius + 5,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * ratio
    );
    ctx.stroke();
  }

  // Stylized grenade icon inside button (shared with grenade pickup!)
  drawGrenadeIcon(ctx, layout.grenadeX, layout.grenadeY - 3, layout.grenadeRadius / 40);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 9.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(
    state.cookState.cooking ? 'COOKING' : `GREN (${state.player.grenades})`,
    layout.grenadeX,
    layout.grenadeY + layout.grenadeRadius - 10
  );

  // Highlight all 4 controls with bright dashed gold drag rings when in "Move Controls" mode!
  if (state.isCustomizingControls) {
    const draggingId = state.input.getDraggingControlId();
    const items: { id: 'joy' | 'aim' | 'grenade' | 'weapon'; x: number; y: number; r: number; label: string }[] = [
      { id: 'joy', x: layout.joyCenterX, y: layout.joyCenterY, r: layout.joyRadius, label: 'MOVE' },
      { id: 'aim', x: layout.aimX, y: layout.aimY, r: layout.aimRadius, label: 'AIM' },
      { id: 'grenade', x: layout.grenadeX, y: layout.grenadeY, r: layout.grenadeRadius, label: 'GRENADE' },
      { id: 'weapon', x: layout.weaponX, y: layout.weaponY, r: layout.weaponRadius, label: 'GUN' }
    ];
    for (const item of items) {
      const isActive = draggingId === item.id;
      ctx.save();
      ctx.globalAlpha = 0.95;
      ctx.strokeStyle = isActive ? '#56f082' : '#ffd447';
      ctx.lineWidth = isActive ? 4 : 2.8;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(item.x, item.y, item.r + 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = '900 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = INK;
      ctx.strokeText(`✥ ${item.label}`, item.x, item.y - item.r - 12);
      ctx.fillStyle = isActive ? '#7dffaa' : '#ffd447';
      ctx.fillText(`✥ ${item.label}`, item.x, item.y - item.r - 12);
      ctx.restore();
    }
  }

  ctx.restore();
}

function drawSettingsCogIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#ffffff';
  const teeth = 8;
  ctx.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const rad = i % 2 === 0 ? r + 2.4 : r - 0.6;
    const a = (i / (teeth * 2)) * Math.PI * 2;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#18241f';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWaveBanner(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  text: string,
  timer: number
): void {
  const alpha = Math.min(1, timer / 0.55);
  const compact = viewW < 560;
  const boxW = Math.min(viewW - 32, compact ? 350 : 500);
  const boxH = compact ? 52 : 60;
  const x = (viewW - boxW) / 2;
  const y = viewH * 0.22;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(18, 22, 20, 0.88)';
  ctx.strokeStyle = text.includes('FINAL') ? '#ff5847' : '#ffd447';
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, boxW, boxH, 12);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${compact ? 14 : 18}px system-ui, sans-serif`;
  ctx.fillStyle = text.includes('FINAL') ? '#ff8b7d' : '#ffd447';
  ctx.fillText(text, viewW / 2, y + boxH / 2 + 1, boxW - 24);
  ctx.restore();
}

function drawScopeTargetIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  active: boolean
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = active ? '#ffdf6b' : '#ffffff';
  ctx.lineWidth = 2.4;

  // Outer scope ring
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
  ctx.stroke();

  // Inner target circle
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
  ctx.stroke();

  // Crosshair ticks extending slightly beyond ring
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-r * 1.05, 0);
  ctx.lineTo(-r * 0.28, 0);
  ctx.moveTo(r * 0.28, 0);
  ctx.lineTo(r * 1.05, 0);
  ctx.moveTo(0, -r * 1.05);
  ctx.lineTo(0, -r * 0.28);
  ctx.moveTo(0, r * 0.28);
  ctx.lineTo(0, r * 1.05);
  ctx.stroke();

  // Center red/gold reticle dot
  ctx.fillStyle = active ? '#ff4f3d' : '#ff6b57';
  ctx.beginPath();
  ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawShootButtonWeaponIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  weapon: WeaponId,
  scale: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#151e18';
  ctx.lineWidth = 1.4;

  if (weapon === 'pistol') {
    // Compact handgun
    roundRect(ctx, -12, -7, 24, 7, 2);
    ctx.fill();
    ctx.stroke();
    // Slanted grip
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-5, 12);
    ctx.lineTo(-12, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Sight
    ctx.fillRect(8, -9.5, 3, 2.5);
  } else if (weapon === 'smg') {
    // Submachine gun with vertical stick magazine & stubby barrel
    roundRect(ctx, -18, -6, 28, 7, 2);
    ctx.fill();
    ctx.stroke();
    // Barrel
    ctx.fillRect(10, -4.5, 9, 3.5);
    // Stick magazine
    ctx.fillRect(0, 1, 4.5, 13);
    ctx.strokeRect(0, 1, 4.5, 13);
    // Rear grip
    ctx.fillRect(-13, 1, 5.5, 10);
    ctx.strokeRect(-13, 1, 5.5, 10);
  } else if (weapon === 'assault') {
    // Assault rifle with stock, curved mag, top rail & long barrel
    // Stock
    ctx.beginPath();
    ctx.moveTo(-23, -5);
    ctx.lineTo(-12, -5);
    ctx.lineTo(-12, 2);
    ctx.lineTo(-23, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Receiver & handguard
    roundRect(ctx, -12, -6, 25, 7, 2);
    ctx.fill();
    ctx.stroke();
    // Top carry handle
    ctx.fillRect(-7, -9.5, 12, 3.5);
    // Long barrel
    ctx.fillRect(13, -4.5, 11, 3.2);
    // Curved mag
    ctx.beginPath();
    ctx.moveTo(1, 1);
    ctx.lineTo(6, 1);
    ctx.lineTo(8, 12);
    ctx.lineTo(3, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Grip
    ctx.fillRect(-9, 1, 5, 9);
  } else if (weapon === 'sniper') {
    // Long sniper rifle with prominent scope
    // Stock
    ctx.beginPath();
    ctx.moveTo(-24, -3);
    ctx.lineTo(-12, -4);
    ctx.lineTo(-12, 3);
    ctx.lineTo(-24, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Receiver
    ctx.fillRect(-12, -4.5, 19, 5.5);
    ctx.strokeRect(-12, -4.5, 19, 5.5);
    // Very long slender barrel + muzzle brake
    ctx.fillRect(7, -3.5, 18, 2.8);
    ctx.fillRect(23, -5, 3, 5.5);
    // Mounted scope
    roundRect(ctx, -9, -11.5, 16, 4.5, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(-5, -7, 2.2, 2.5);
    ctx.fillRect(2, -7, 2.2, 2.5);
    // Grip
    ctx.fillRect(-10, 1, 4.5, 8);
  } else if (weapon === 'rocket') {
    // Shoulder-fired Rocket Launcher (RPG tube + flared exhaust + warhead!)
    // Rear exhaust cone
    ctx.beginPath();
    ctx.moveTo(-24, -8);
    ctx.lineTo(-17, -4.5);
    ctx.lineTo(-17, 4.5);
    ctx.lineTo(-24, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Main launch tube
    roundRect(ctx, -18, -5.5, 31, 11, 3);
    ctx.fill();
    ctx.stroke();
    // Warhead nose cone
    ctx.fillStyle = '#ffdf6b';
    ctx.beginPath();
    ctx.moveTo(13, -7);
    ctx.lineTo(25, 0);
    ctx.lineTo(13, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Underslung handle
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-6, 5.5, 5, 7);
    ctx.fillRect(4, 5.5, 4.5, 6);
  }

  ctx.restore();
}

function drawExtractionChopper(
  ctx: CanvasRenderingContext2D,
  v: VictorySequence,
  time: number
): void {
  // Pulsing LZ smoke/flare ring on the ground during approach & boarding
  if (v.phase === 'chopper_in' || v.phase === 'boarding') {
    const pulse = 0.5 + 0.5 * Math.sin(time * 7);
    ctx.save();
    ctx.strokeStyle = `rgba(94, 255, 138, ${0.45 + pulse * 0.4})`;
    ctx.lineWidth = 3.5;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(v.lzX, v.lzY, 44 + pulse * 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  const scale = 1 + v.altitude * 0.44;
  const shadowOffX = 16 + v.altitude * 62;
  const shadowOffY = 20 + v.altitude * 78;

  // Ground shadow
  ctx.save();
  ctx.translate(v.x + shadowOffX, v.y + shadowOffY);
  ctx.rotate(v.angle);
  ctx.fillStyle = `rgba(0, 0, 0, ${Math.max(0.12, 0.34 - v.altitude * 0.16)})`;
  ctx.beginPath();
  ctx.ellipse(4, 0, 56, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-92, -6, 48, 12);
  ctx.restore();

  // Helicopter body
  ctx.save();
  ctx.translate(v.x, v.y);
  ctx.scale(scale, scale);
  ctx.rotate(v.angle);

  // Landing skids
  ctx.strokeStyle = '#1f2622';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-26, -24);
  ctx.lineTo(30, -24);
  ctx.moveTo(-26, 24);
  ctx.lineTo(30, 24);
  ctx.stroke();

  // Tail boom
  ctx.fillStyle = '#3f5735';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-26, -11);
  ctx.lineTo(-96, -5);
  ctx.lineTo(-96, 5);
  ctx.lineTo(-26, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Horizontal tail stabilizers & gold stripe
  ctx.fillStyle = '#4e6b42';
  roundRect(ctx, -78, -19, 12, 38, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffd447';
  ctx.fillRect(-52, -7.5, 8, 15);

  // Tail rotor (spinning flicker)
  ctx.strokeStyle = '#dce6df';
  ctx.lineWidth = 3;
  const tailSpin = Math.sin(v.rotorAngle * 2.2) * 12;
  ctx.beginPath();
  ctx.moveTo(-93, -8 - Math.abs(tailSpin) * 0.4);
  ctx.lineTo(-93, -8 + Math.abs(tailSpin) * 0.4 + 4);
  ctx.stroke();

  // Main transport fuselage
  ctx.fillStyle = '#4c6940';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(54, 0);
  ctx.quadraticCurveTo(50, -22, 16, -22);
  ctx.lineTo(-24, -18);
  ctx.quadraticCurveTo(-36, -12, -36, 0);
  ctx.quadraticCurveTo(-36, 12, -24, 18);
  ctx.lineTo(16, 22);
  ctx.quadraticCurveTo(50, 22, 54, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Warm cabin door glow while heroes are boarding
  if (v.phase === 'boarding') {
    ctx.fillStyle = '#ffe27a';
    ctx.fillRect(-10, -22, 22, 5);
    ctx.fillRect(-10, 17, 22, 5);
  }

  // Tinted cockpit windshield
  ctx.fillStyle = '#254457';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(47, 0);
  ctx.quadraticCurveTo(43, -15, 22, -15);
  ctx.lineTo(18, 0);
  ctx.lineTo(22, 15);
  ctx.quadraticCurveTo(43, 15, 47, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cockpit glare
  ctx.strokeStyle = 'rgba(180, 238, 255, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(39, -7);
  ctx.lineTo(27, -11);
  ctx.stroke();

  // Gold star emblem on roof
  drawMiniStar(ctx, -12, 0, 8, '#ffd447');

  // Spinning main rotor motion-blur disc + 4 crisp blades
  ctx.fillStyle = 'rgba(20, 28, 24, 0.16)';
  ctx.beginPath();
  ctx.arc(0, 0, 84, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(235, 245, 240, 0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.save();
  ctx.rotate(v.rotorAngle);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = 'rgba(28, 36, 32, 0.86)';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    roundRect(ctx, 6, -4, 78, 8, 3);
    ctx.fill();
    ctx.stroke();
    // Yellow blade tip stripe
    ctx.fillStyle = '#ffd447';
    ctx.fillRect(74, -3.5, 7, 7);
  }
  ctx.restore();

  // Central rotor mast hub
  ctx.fillStyle = '#2a332e';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawMissionSuccessEmblem(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  levelName: string,
  v: VictorySequence
): void {
  const fadeIn = Math.min(1, v.totalElapsed / 0.35);
  const fadeOut = v.phase === 'emblem' ? 1 : Math.max(0, 1 - v.phaseTimer / 0.65);
  const alpha = Math.max(0, Math.min(fadeIn, fadeOut));
  const popScale = 0.85 + 0.15 * Math.min(1, v.totalElapsed / 0.32);

  const compact = viewW < 560;
  const cx = viewW / 2;
  const cy = viewH * (compact ? 0.38 : 0.36);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  ctx.scale(popScale * (compact ? 0.82 : 1), popScale * (compact ? 0.82 : 1));

  // Subtle dark tactical backdrop plaque
  ctx.fillStyle = 'rgba(12, 20, 16, 0.86)';
  ctx.strokeStyle = '#ffd447';
  ctx.lineWidth = 3.5;
  roundRect(ctx, -230, -118, 460, 232, 20);
  ctx.fill();
  ctx.stroke();

  // Inner gold trim border
  ctx.strokeStyle = 'rgba(255, 212, 71, 0.32)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, -220, -108, 440, 212, 14);
  ctx.stroke();

  // ---- SPECIAL FORCES WINGED SHIELD EMBLEM ----
  ctx.save();
  ctx.translate(0, -36);

  // Golden outstretched wings (left & right)
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.scale(dir, 1);
    ctx.fillStyle = '#f2be35';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(24, -14);
    ctx.lineTo(106, -34);
    ctx.lineTo(94, -16);
    ctx.lineTo(102, -6);
    ctx.lineTo(84, 4);
    ctx.lineTo(90, 14);
    ctx.lineTo(24, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Feather accent lines
    ctx.strokeStyle = '#996f14';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(34, -8);
    ctx.lineTo(88, -20);
    ctx.moveTo(34, 2);
    ctx.lineTo(76, -4);
    ctx.stroke();
    ctx.restore();
  }

  // Crossed tactical blades behind shield
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.rotate(dir * 0.62);
    ctx.fillStyle = '#dce6e0';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -56);
    ctx.lineTo(6, -36);
    ctx.lineTo(4, 34);
    ctx.lineTo(-4, 34);
    ctx.lineTo(-6, -36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Crossguard & hilt
    ctx.fillStyle = '#ffd447';
    ctx.fillRect(-11, 24, 22, 5);
    ctx.fillStyle = '#3b2b1e';
    ctx.fillRect(-3.5, 29, 7, 15);
    ctx.restore();
  }

  // Central Heraldic Shield
  ctx.fillStyle = '#1e4d30';
  ctx.strokeStyle = '#ffd447';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -44);
  ctx.lineTo(36, -30);
  ctx.lineTo(31, 14);
  ctx.quadraticCurveTo(22, 36, 0, 48);
  ctx.quadraticCurveTo(-22, 36, -31, 14);
  ctx.lineTo(-36, -30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner shield bevel
  ctx.fillStyle = '#296942';
  ctx.beginPath();
  ctx.moveTo(0, -36);
  ctx.lineTo(28, -24);
  ctx.lineTo(24, 11);
  ctx.quadraticCurveTo(16, 29, 0, 39);
  ctx.closePath();
  ctx.fill();

  // Gleaming 5-point Gold Star inside shield
  drawMiniStar(ctx, 0, -2, 22, '#ffd447');
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // "SPECIAL FORCES" crest ribbon
  ctx.fillStyle = '#d93829';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  roundRect(ctx, -64, 28, 128, 20, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff5c0';
  ctx.font = '900 10.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SPECIAL FORCES', 0, 38.5);
  ctx.restore();

  // ---- "MISSION SUCCESS" HEADLINE ----
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#0d1410';
  ctx.strokeText('MISSION SUCCESS!', 0, 56);
  ctx.fillStyle = '#ffd447';
  ctx.fillText('MISSION SUCCESS!', 0, 56);

  ctx.fillStyle = '#8ef5b4';
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillText(`${levelName.toUpperCase()} SECURED — STAND BY FOR EXTRACTION`, 0, 90);

  ctx.restore();
}

function drawDeploySplash(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  state: RenderState
): void {
  const total = 2.9;
  const elapsed = total - state.deploySplashTimer;
  const fadeIn = Math.min(1, elapsed / 0.25);
  const fadeOut = Math.min(1, state.deploySplashTimer / 0.55);
  const alpha = Math.max(0, Math.min(fadeIn, fadeOut));
  const slideOffset = (1 - fadeIn) * 16;

  const compact = viewW < 560;
  const boxW = Math.min(viewW - 36, compact ? 360 : 520);
  const boxH = compact ? 106 : 122;
  const x = (viewW - boxW) / 2;
  const y = viewH * 0.27 - boxH / 2 + slideOffset;

  ctx.save();
  ctx.globalAlpha = alpha;

  // Bold cel-shaded tactical splash banner
  ctx.fillStyle = 'rgba(14, 22, 18, 0.88)';
  ctx.strokeStyle = '#ffd447';
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, boxW, boxH, 14);
  ctx.fill();
  ctx.stroke();

  // Top accent bar
  ctx.fillStyle = 'rgba(255, 212, 71, 0.16)';
  roundRect(ctx, x + 3, y + 3, boxW - 6, 28, 10);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Mission tag
  ctx.fillStyle = '#9ef5be';
  ctx.font = `800 ${compact ? 11 : 12.5}px system-ui, sans-serif`;
  ctx.fillText(
    `MISSION ${state.level.index + 1}  •  ${state.level.name.toUpperCase()}`,
    viewW / 2,
    y + 18
  );

  // Big Objective Headline
  ctx.fillStyle = '#ffd447';
  ctx.font = `900 ${compact ? 18 : 24}px system-ui, sans-serif`;
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#0e1612';
  ctx.strokeText(state.level.objectiveHeadline, viewW / 2, y + (compact ? 54 : 62), boxW - 24);
  ctx.fillText(state.level.objectiveHeadline, viewW / 2, y + (compact ? 54 : 62), boxW - 24);

  // Sub-detail line
  ctx.fillStyle = '#ddebe3';
  ctx.font = `600 ${compact ? 11 : 13}px system-ui, sans-serif`;
  ctx.fillText(state.level.objectiveText, viewW / 2, y + (compact ? 84 : 96), boxW - 28);

  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}
