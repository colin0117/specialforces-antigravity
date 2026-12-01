import { describe, expect, it, vi } from 'vitest';
import { POWERUP_DURATIONS, SOLDIER_CLASSES, WEAPONS } from '../../src/game/config';
import { createHeadlessEngine, stepSeconds } from './testHarness';

describe('GameEngine — Headless Gameplay, Combat & Animation Simulation', () => {
  it('orders weapon ranges cleanly from Pistol < SMG < Assault Rifle < Rocket < Sniper', () => {
    expect(WEAPONS.pistol.range).toBeLessThan(WEAPONS.smg.range);
    expect(WEAPONS.smg.range).toBeLessThan(WEAPONS.assault.range);
    expect(WEAPONS.assault.range).toBeLessThan(WEAPONS.rocket.range);
    expect(WEAPONS.rocket.range).toBeLessThan(WEAPONS.sniper.range);
  });

  it('manages multi-weapon inventory and loops through owned weapons cleanly', () => {
    const { engine } = createHeadlessEngine();
    engine.startNewCampaign('commando');
    engine.launchMission(0);

    const world = engine.getDebugWorld();
    // Commando starts with Pistol + SMG (SMG active)
    expect(world.player.ownedWeapons).toEqual(['pistol', 'smg']);
    expect(world.player.activeWeapon).toBe('smg');

    // Add a Rocket Launcher pickup right on player and step 1 frame
    world.pickups.push({ id: 9999, kind: 'weapon_rocket', x: world.player.x, y: world.player.y, bobOffset: 0 });
    engine.step(1 / 60);

    expect(world.player.ownedWeapons).toEqual(['pistol', 'smg', 'rocket']);
    expect(world.player.activeWeapon).toBe('rocket');

    // Cycle with KeyQ -> loops cleanly back to pistol -> smg -> rocket
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ' }));
    engine.step(1 / 60);
    expect(world.player.activeWeapon).toBe('pistol');

    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ' }));
    engine.step(1 / 60);
    expect(world.player.activeWeapon).toBe('smg');

    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ' }));
    engine.step(1 / 60);
    expect(world.player.activeWeapon).toBe('rocket');

    engine.destroy();
  });

  it('gives Medic roughly half health, passive auto-heal, and 100% full-heal medkits', () => {
    expect(SOLDIER_CLASSES.medic.maxHp).toBeLessThanOrEqual(Math.ceil(SOLDIER_CLASSES.commando.maxHp * 0.55));

    const { engine } = createHeadlessEngine();
    engine.startNewCampaign('medic');
    engine.launchMission(0);

    const world = engine.getDebugWorld();
    // Clear enemies so nobody shoots during regen check
    world.enemies.length = 0;
    // Keep 1 dummy far away so mission doesn't immediately complete
    world.enemies.push({
      id: 8888,
      kind: 'rifleman',
      x: 100,
      y: 100,
      radius: 14,
      facingX: 0,
      facingY: 1,
      turretAngle: 0,
      hp: 50,
      maxHp: 50,
      speed: 0,
      fireCooldown: 99,
      burstRemaining: 0,
      burstTimer: 0,
      specialCooldown: 99,
      patrolOriginX: 100,
      patrolOriginY: 100,
      patrolAngle: 0,
      alerted: false,
      walkPhase: 0,
      hitFlashTimer: 0,
      muzzleFlashTimer: 0
    });

    // Drop HP to 10 and verify passive auto-heal ticks upward
    world.player.hp = 10;
    stepSeconds(engine, 1.0);
    expect(world.player.hp).toBeGreaterThan(12);

    // Drop HP to 5 and collect a Medkit -> Medic must heal to 100% maxHp!
    world.player.hp = 5;
    world.pickups.push({ id: 9991, kind: 'medkit', x: world.player.x, y: world.player.y, bobOffset: 0 });
    engine.step(1 / 60);
    expect(world.player.hp).toBe(world.player.maxHp);

    engine.destroy();
  });

  it('allows only one active timed power-up at a time, counts down, and Blue Shield blocks damage', () => {
    const { engine } = createHeadlessEngine();
    engine.startNewCampaign('grunt');
    engine.launchMission(0);

    const world = engine.getDebugWorld();
    world.player.invulnTimer = 0;

    // Pick up Blue Shield
    world.pickups.push({ id: 9001, kind: 'shield', x: world.player.x, y: world.player.y, bobOffset: 0 });
    engine.step(1 / 60);
    expect(world.player.activePowerup?.kind).toBe('shield');

    // Enemy bullet hits player while Shield is active -> HP stays untouched!
    const hpBefore = world.player.hp;
    world.bullets.push({
      id: 9002,
      fromPlayer: false,
      weaponId: 'enemy',
      x: world.player.x,
      y: world.player.y,
      vx: 0,
      vy: 0,
      damage: 40,
      traveled: 0,
      maxRange: 200,
      piercing: false,
      explosiveRadius: 0,
      hitIds: new Set<number>(),
      color: '#ff694a'
    });
    engine.step(1 / 60);
    expect(world.player.hp).toBe(hpBefore);

    // Pick up Auto-Aim -> replaces Shield (strictly one power-up at a time!)
    world.pickups.push({ id: 9003, kind: 'auto_aim', x: world.player.x, y: world.player.y, bobOffset: 0 });
    engine.step(1 / 60);
    expect(world.player.activePowerup?.kind).toBe('auto_aim');

    // Step past Auto-Aim duration -> expires back to null
    stepSeconds(engine, POWERUP_DURATIONS.auto_aim + 0.2);
    expect(world.player.activePowerup).toBeNull();

    engine.destroy();
  });

  it('auto-fires automatically when an enemy enters the gun sight line and K9 dog attacks close enemies', () => {
    const { engine } = createHeadlessEngine();
    engine.startNewCampaign('commando');
    engine.launchMission(0);

    const world = engine.getDebugWorld();
    world.enemies.length = 0;
    // Place an enemy directly north (where player faces by default) within SMG range
    world.enemies.push({
      id: 7001,
      kind: 'rifleman',
      x: world.player.x,
      y: world.player.y - 160,
      radius: 14,
      facingX: 0,
      facingY: 1,
      turretAngle: 0,
      hp: 60,
      maxHp: 60,
      speed: 0,
      fireCooldown: 99,
      burstRemaining: 0,
      burstTimer: 0,
      specialCooldown: 99,
      patrolOriginX: world.player.x,
      patrolOriginY: world.player.y - 160,
      patrolAngle: 0,
      alerted: false,
      walkPhase: 0,
      hitFlashTimer: 0,
      muzzleFlashTimer: 0
    });

    const ammoBefore = world.player.weaponAmmo.smg;
    stepSeconds(engine, 0.25);
    // Fired automatically without pressing Space!
    expect(world.player.weaponAmmo.smg).toBeLessThan(ammoBefore);

    // Spawn K9 Dog and place an enemy within 1/3 pistol range (~70px away)
    world.pickups.push({ id: 7002, kind: 'dog', x: world.player.x, y: world.player.y, bobOffset: 0 });
    engine.step(1 / 60);
    expect(world.dogs.length).toBe(1);

    // Face away so player doesn't shoot this close enemy; let K9 maul it!
    world.player.facingX = 0;
    world.player.facingY = 1;
    const closeEnemy = {
      id: 7003,
      kind: 'rifleman' as const,
      x: world.player.x - 55,
      y: world.player.y,
      radius: 14,
      facingX: 1,
      facingY: 0,
      turretAngle: 0,
      hp: 58,
      maxHp: 58,
      speed: 0,
      fireCooldown: 99,
      burstRemaining: 0,
      burstTimer: 0,
      specialCooldown: 99,
      patrolOriginX: world.player.x - 55,
      patrolOriginY: world.player.y,
      patrolAngle: 0,
      alerted: false,
      walkPhase: 0,
      hitFlashTimer: 0,
      muzzleFlashTimer: 0
    };
    world.enemies.push(closeEnemy);

    stepSeconds(engine, 1.0);
    expect(closeEnemy.hp).toBeLessThan(58);

    engine.destroy();
  });

  it('cooks off critically damaged explosive vehicles and deals universal blast damage to our team too', () => {
    const { engine } = createHeadlessEngine();
    engine.startNewCampaign('grunt');
    engine.launchMission(0);

    const world = engine.getDebugWorld();
    world.player.invulnTimer = 0;
    // Place a critically burning car right next to the player
    world.obstacles.push({
      id: 9500,
      kind: 'car',
      x: world.player.x + 24,
      y: world.player.y - 20,
      w: 78,
      h: 44,
      blocksMovement: true,
      blocksBullets: true,
      destructible: true,
      hp: 8, // < 20% of 95 -> actively cooking off!
      maxHp: 95
    });

    const hpBefore = world.player.hp;
    stepSeconds(engine, 1.8);

    // Car must have exploded (removed from obstacles) and damaged the nearby player!
    expect(world.obstacles.some((o) => o.id === 9500)).toBe(false);
    expect(world.player.hp).toBeLessThan(hpBefore);

    engine.destroy();
  });

  it('plays the full Mission Complete -> Emblem -> Helicopter Inbound -> Hero/Dog Boarding -> Flyaway -> Debrief animation deterministically', () => {
    const { engine } = createHeadlessEngine();
    engine.startNewCampaign('commando');
    engine.launchMission(0);

    const world = engine.getDebugWorld();
    // Recruit both a Wingman and a K9 Dog before clearing the sector
    world.pickups.push({ id: 8101, kind: 'wingman', x: world.player.x, y: world.player.y, bobOffset: 0 });
    world.pickups.push({ id: 8102, kind: 'dog', x: world.player.x, y: world.player.y, bobOffset: 0 });
    engine.step(1 / 60);
    expect(world.wingmen.length).toBe(1);
    expect(world.dogs.length).toBe(1);

    // Eliminate all enemies -> Victory Sequence starts in 'emblem' phase!
    world.enemies.length = 0;
    engine.step(1 / 60);
    expect(engine.getSnapshot().victoryPhase).toBe('emblem');

    // Step 2.6s -> transitions to 'chopper_in'
    stepSeconds(engine, 2.6);
    expect(engine.getSnapshot().victoryPhase).toBe('chopper_in');

    // Step 2.0s -> chopper lands, enters 'boarding'
    stepSeconds(engine, 2.0);
    expect(['boarding', 'fly_out']).toContain(engine.getSnapshot().victoryPhase);

    // Step 2.4s -> all surviving heroes board and chopper takes off ('fly_out')
    stepSeconds(engine, 2.4);
    expect(['fly_out', null]).toContain(engine.getSnapshot().victoryPhase);

    // Finish liftoff -> transitions cleanly to 'debrief', awards medals & marks Mission 1 completed!
    stepSeconds(engine, 2.5);
    const finalSnap = engine.getSnapshot();
    expect(finalSnap.screen).toBe('debrief');
    expect(finalSnap.medals).toBeGreaterThanOrEqual(3);
    expect(finalSnap.completedLevels).toContain(0);

    // Verify Barracks upgrade spending works cleanly with earned medals
    const medalsBefore = finalSnap.medals;
    expect(engine.buyUpgrade('vitality')).toBe(true);
    expect(engine.getSnapshot().medals).toBe(medalsBefore - 2);

    engine.destroy();
  });

  it('Defend the Flag spawns 4 allies, escalates through 4 waves with wall-destroying tanks, and wins after final wave', () => {
    const { engine } = createHeadlessEngine();
    engine.startNewCampaign('grunt');
    engine.launchMission(3); // Level 4: Defend the Flag

    const snap1 = engine.getSnapshot();
    expect(snap1.biome).toBe('hill');
    expect(snap1.wingmenCount).toBe(4);
    expect(snap1.currentWave).toBe(1);
    expect(snap1.totalWaves).toBe(4);

    const world = engine.getDebugWorld();
    const initialWalls = world.obstacles.filter((o) => o.kind === 'wall');
    expect(initialWalls.length).toBeGreaterThanOrEqual(8);

    // Clear Waves 1, 2, 3 -> each triggers intermission and spawns harder waves
    for (let w = 1; w <= 3; w++) {
      world.enemies.length = 0;
      stepSeconds(engine, 3.0);
      expect(engine.getSnapshot().currentWave).toBe(w + 1);
      expect(world.enemies.length).toBeGreaterThan(8);
    }

    // Final Wave 4 MUST include armored siege tanks!
    const siegeTanks = world.enemies.filter((e) => e.kind === 'siege_tank');
    expect(siegeTanks.length).toBe(3);

    // Verify a tank cannon shell hitting a fortress wall destroys it!
    const targetWall = world.obstacles.find((o) => o.kind === 'wall')!;
    targetWall.hp = 120; // Damaged wall hit by tank shell
    world.bullets.push({
      id: 99100,
      fromPlayer: false,
      weaponId: 'rocket',
      x: targetWall.x + targetWall.w / 2,
      y: targetWall.y + targetWall.h / 2,
      vx: 0,
      vy: 0,
      damage: 34,
      traveled: 0,
      maxRange: 640,
      piercing: false,
      explosiveRadius: 62,
      hitIds: new Set<number>(),
      color: '#ff5232'
    });
    engine.step(1 / 60);
    expect(world.obstacles.some((o) => o.id === targetWall.id)).toBe(false);

    // Clear final wave -> Mission Complete & Helicopter Extraction begins!
    world.enemies.length = 0;
    engine.step(1 / 60);
    expect(engine.getSnapshot().victoryPhase).toBe('emblem');

    engine.destroy();
  });

  it('Defend the Flag immediately fails the mission if any enemy reaches the flag', () => {
    const { engine } = createHeadlessEngine();
    engine.startNewCampaign('commando');
    engine.launchMission(3); // Level 4: Defend the Flag

    const flag = engine.getCurrentLevel().flagPosition!;
    const world = engine.getDebugWorld();
    // Place an enemy right on top of the flag
    world.enemies[0].x = flag.x;
    world.enemies[0].y = flag.y;
    engine.step(1 / 60);

    const snap = engine.getSnapshot();
    expect(snap.screen).toBe('gameover');
    expect(snap.failureReason?.toLowerCase()).toContain('flag');

    engine.destroy();
  });

  it('drops an ammo chest on enemy death when drop chance triggers', () => {
    const randSpy = vi.spyOn(Math, 'random').mockReturnValue(0.1); // Guaranteed < 0.32 ammo chest drop
    const { engine } = createHeadlessEngine();
    engine.startNewCampaign('grunt');
    engine.launchMission(0);

    const world = engine.getDebugWorld();
    const enemy = world.enemies[0];
    enemy.hp = 10;
    const ammoBefore = world.pickups.filter((p) => p.kind === 'ammo').length;

    // Hit enemy with a fatal bullet
    world.bullets.push({
      id: 99200,
      fromPlayer: true,
      weaponId: 'assault',
      x: enemy.x,
      y: enemy.y,
      vx: 0,
      vy: 0,
      damage: 40,
      traveled: 0,
      maxRange: 500,
      piercing: false,
      explosiveRadius: 0,
      hitIds: new Set<number>(),
      color: '#ff9f2e'
    });
    engine.step(1 / 60);

    const ammoAfter = world.pickups.filter((p) => p.kind === 'ammo').length;
    expect(ammoAfter).toBe(ammoBefore + 1);

    randSpy.mockRestore();
    engine.destroy();
  });
});
