import { describe, expect, it } from 'vitest';
import { LEVELS } from '../../src/game/levels';
import { LevelDefinition } from '../../src/game/types';

function pointBlocked(level: LevelDefinition, x: number, y: number, radius: number): boolean {
  const onBridge = level.obstacles.some(
    (o) =>
      o.kind === 'bridge' &&
      x >= o.x - 4 &&
      x <= o.x + o.w + 4 &&
      y >= o.y - 4 &&
      y <= o.y + o.h + 4
  );

  for (const obs of level.obstacles) {
    if (!obs.blocksMovement) continue;
    if (obs.kind === 'water' && onBridge) continue;
    const cx = Math.max(obs.x, Math.min(x, obs.x + obs.w));
    const cy = Math.max(obs.y, Math.min(y, obs.y + obs.h));
    if ((x - cx) ** 2 + (y - cy) ** 2 < radius * radius) {
      return true;
    }
  }
  return false;
}

describe('Level Definitions — Data & Layout Integrity', () => {
  it('defines 4 sequentially indexed levels with clear objectives', () => {
    expect(LEVELS.length).toBe(4);
    LEVELS.forEach((lvl, idx) => {
      expect(lvl.index).toBe(idx);
      expect(lvl.name.length).toBeGreaterThan(0);
      expect(lvl.objectiveHeadline.length).toBeGreaterThan(0);
      expect(lvl.enemies.length).toBeGreaterThan(0);
      expect(lvl.pickups.length).toBeGreaterThan(0);
    });
  });

  it('places player spawn inside bounds and clear of solid obstacles on every level', () => {
    for (const lvl of LEVELS) {
      const { x, y } = lvl.playerStart;
      expect(x).toBeGreaterThan(30);
      expect(x).toBeLessThan(lvl.width - 30);
      expect(y).toBeGreaterThan(30);
      expect(y).toBeLessThan(lvl.height - 30);
      expect(pointBlocked(lvl, x, y, 15)).toBe(false);
    }
  });

  it('places every pickup inside bounds and reachable (not trapped inside solid obstacles)', () => {
    for (const lvl of LEVELS) {
      for (const p of lvl.pickups) {
        expect(p.x).toBeGreaterThan(20);
        expect(p.x).toBeLessThan(lvl.width - 20);
        expect(p.y).toBeGreaterThan(20);
        expect(p.y).toBeLessThan(lvl.height - 20);
        expect(
          pointBlocked(lvl, p.x, p.y, 10),
          `${lvl.name}: pickup ${p.kind} at (${p.x}, ${p.y}) overlaps a solid obstacle`
        ).toBe(false);
      }
    }
  });

  it('configures objective-specific entities properly (hostage + evac on Level 2, tank boss on Level 3)', () => {
    for (const lvl of LEVELS) {
      if (lvl.objectiveType === 'rescue_hostage') {
        expect(lvl.hostageStart).toBeDefined();
        expect(lvl.extractionZone).toBeDefined();
        if (lvl.hostageStart) {
          expect(pointBlocked(lvl, lvl.hostageStart.x, lvl.hostageStart.y, 12)).toBe(false);
        }
      }
      if (lvl.objectiveType === 'defeat_boss') {
        const hasBoss = lvl.enemies.some((e) => e.kind === 'boss_tank');
        expect(hasBoss).toBe(true);
      }
      if (lvl.objectiveType === 'defend_waves') {
        expect(lvl.name).toBe('Defend the Flag');
        expect(lvl.flagPosition).toBeDefined();
        if (lvl.flagPosition) {
          expect(pointBlocked(lvl, lvl.flagPosition.x, lvl.flagPosition.y, 14)).toBe(false);
        }
        expect(lvl.startingAllies?.length).toBe(4);
        expect(lvl.totalWaves).toBeGreaterThanOrEqual(3);
        expect(lvl.obstacles.filter((o) => o.kind === 'wall').length).toBeGreaterThanOrEqual(8);
        for (const ally of lvl.startingAllies ?? []) {
          expect(pointBlocked(lvl, ally.x, ally.y, 13)).toBe(false);
        }
      }
    }
  });
});
