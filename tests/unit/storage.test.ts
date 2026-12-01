import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearSessionControlPositions,
  getSessionControlPositions,
  getSessionHighScore,
  saveSessionControlPositions,
  saveSessionHighScore
} from '../../src/game/storage';

describe('Session Cookie Storage (High Score & Control Positions)', () => {
  beforeEach(() => {
    document.cookie = 'sf_highscore=; path=/; max-age=0';
    document.cookie = 'sf_controls=; path=/; max-age=0';
  });

  it('returns 0 when no session cookie exists', () => {
    expect(getSessionHighScore()).toBe(0);
  });

  it('saves higher scores into sf_highscore cookie and never overwrites with lower scores', () => {
    expect(saveSessionHighScore(450)).toBe(450);
    expect(getSessionHighScore()).toBe(450);
    expect(document.cookie).toContain('sf_highscore=450');

    // Lower score should keep existing high score
    expect(saveSessionHighScore(200)).toBe(450);
    expect(getSessionHighScore()).toBe(450);

    // Higher score updates cookie
    expect(saveSessionHighScore(1250)).toBe(1250);
    expect(getSessionHighScore()).toBe(1250);
  });

  it('saves, loads, and clears custom touch-control positions in sf_controls session cookie', () => {
    expect(getSessionControlPositions()).toBeNull();

    saveSessionControlPositions({
      joy: { x: 0.22, y: 0.78 },
      aim: { x: 0.81, y: 0.74 }
    });
    expect(document.cookie).toContain('sf_controls=');

    const loaded = getSessionControlPositions();
    expect(loaded?.joy).toEqual({ x: 0.22, y: 0.78 });
    expect(loaded?.aim).toEqual({ x: 0.81, y: 0.74 });

    clearSessionControlPositions();
    expect(getSessionControlPositions()).toBeNull();
  });
});
