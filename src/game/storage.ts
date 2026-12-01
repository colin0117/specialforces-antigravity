import { CustomControlPositions, GameSettings } from './types';

const HIGH_SCORE_COOKIE = 'sf_highscore';
const CONTROLS_COOKIE = 'sf_controls';
const SETTINGS_KEY = 'sf_settings_v1';

function readCookie(name: string): string | null {
  const cookies = document.cookie ? document.cookie.split('; ') : [];
  for (const part of cookies) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const rawKey = part.slice(0, eqIdx);
    const rawVal = part.slice(eqIdx + 1);
    if (rawKey === name && rawVal) {
      return decodeURIComponent(rawVal);
    }
  }
  return null;
}

/**
 * Reads high score from a browser session cookie (no expires/Max-Age).
 */
export function getSessionHighScore(): number {
  const raw = readCookie(HIGH_SCORE_COOKIE);
  if (raw) {
    const parsed = Number.parseInt(raw, 10);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return parsed;
    }
  }
  return 0;
}

/**
 * Saves high score into a session cookie (cleared when browser session ends).
 */
export function saveSessionHighScore(score: number): number {
  const current = getSessionHighScore();
  const next = Math.max(current, Math.floor(score));
  document.cookie = `${HIGH_SCORE_COOKIE}=${encodeURIComponent(String(next))}; path=/; SameSite=Lax`;
  return next;
}

/**
 * Reads custom moved touch-control positions from a session cookie (same session storage as high score).
 */
export function getSessionControlPositions(): CustomControlPositions | null {
  const raw = readCookie(CONTROLS_COOKIE);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as CustomControlPositions;
    if (parsed && typeof parsed === 'object') {
      const clean: CustomControlPositions = {};
      for (const key of ['joy', 'aim', 'grenade', 'weapon'] as const) {
        const pt = parsed[key];
        if (
          pt &&
          typeof pt.x === 'number' &&
          typeof pt.y === 'number' &&
          Number.isFinite(pt.x) &&
          Number.isFinite(pt.y)
        ) {
          clean[key] = {
            x: Math.max(0.04, Math.min(0.96, pt.x)),
            y: Math.max(0.08, Math.min(0.95, pt.y))
          };
        }
      }
      return Object.keys(clean).length > 0 ? clean : null;
    }
  } catch {
    // Ignore malformed cookie
  }
  return null;
}

/**
 * Saves custom moved touch-control positions into a session cookie (used by all future games in this session).
 */
export function saveSessionControlPositions(positions: CustomControlPositions): void {
  const compact: CustomControlPositions = {};
  for (const key of ['joy', 'aim', 'grenade', 'weapon'] as const) {
    const pt = positions[key];
    if (pt) {
      compact[key] = {
        x: Math.round(pt.x * 1000) / 1000,
        y: Math.round(pt.y * 1000) / 1000
      };
    }
  }
  document.cookie = `${CONTROLS_COOKIE}=${encodeURIComponent(JSON.stringify(compact))}; path=/; SameSite=Lax`;
}

/**
 * Clears custom touch-control positions from the session cookie (reverts to default layout).
 */
export function clearSessionControlPositions(): void {
  document.cookie = `${CONTROLS_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GameSettings>;
      return {
        muted: Boolean(parsed.muted),
        swapControls: Boolean(parsed.swapControls),
        showTouchControls: parsed.showTouchControls ?? true
      };
    }
  } catch {
    // Ignore storage access restrictions
  }
  return {
    muted: false,
    swapControls: false,
    showTouchControls: true
  };
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage access restrictions
  }
}
