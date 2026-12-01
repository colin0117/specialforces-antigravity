import { describe, expect, it } from 'vitest';
import { GRENADE_CONFIG } from '../../src/game/config';
import { InputController, TouchLayout } from '../../src/game/controls';

function createTestController() {
  const canvas = document.createElement('canvas');
  canvas.getBoundingClientRect = () =>
    ({
      left: 0,
      top: 0,
      right: 1280,
      bottom: 720,
      width: 1280,
      height: 720,
      x: 0,
      y: 0,
      toJSON: () => ({})
    }) as DOMRect;
  const ctrl = new InputController(
    canvas,
    () => {},
    () => {}
  );
  return { ctrl, canvas };
}

function assertLayoutClean(layout: TouchLayout, viewW: number, viewH: number) {
  const circles = [
    { name: 'joystick', x: layout.joyCenterX, y: layout.joyCenterY, r: layout.joyRadius },
    { name: 'aim', x: layout.aimX, y: layout.aimY, r: layout.aimRadius },
    { name: 'grenade', x: layout.grenadeX, y: layout.grenadeY, r: layout.grenadeRadius },
    { name: 'weapon', x: layout.weaponX, y: layout.weaponY, r: layout.weaponRadius }
  ];

  // Every control sits comfortably inside screen bounds (pulled inward from edges)
  for (const c of circles) {
    expect(c.x - c.r, `${c.name} left bound`).toBeGreaterThanOrEqual(20);
    expect(c.x + c.r, `${c.name} right bound`).toBeLessThanOrEqual(viewW - 20);
    expect(c.y - c.r, `${c.name} top bound`).toBeGreaterThanOrEqual(20);
    expect(c.y + c.r, `${c.name} bottom bound`).toBeLessThanOrEqual(viewH - 20);
  }

  // No two controls overlap each other
  for (let i = 0; i < circles.length; i++) {
    for (let j = i + 1; j < circles.length; j++) {
      const a = circles[i];
      const b = circles[j];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      expect(dist, `${a.name} vs ${b.name} overlap`).toBeGreaterThan(a.r + b.r + 4);
    }
  }
}

describe('InputController — Responsive Layout & Grenade Cooking', () => {
  it('places joystick on LEFT and aim/gun/grenade on RIGHT by default without overlap across viewports', () => {
    const { ctrl } = createTestController();
    const viewports: [number, number][] = [
      [1280, 720], // Desktop landscape
      [390, 844], // Mobile portrait (iPhone 14)
      [844, 390], // Mobile landscape
      [768, 1024] // Tablet portrait
    ];

    for (const [w, h] of viewports) {
      ctrl.swapControls = false;
      const layout = ctrl.getTouchLayout(w, h);
      assertLayoutClean(layout, w, h);
      expect(layout.joyCenterX).toBeLessThan(w / 2);
      expect(layout.aimX).toBeGreaterThan(w / 2);
      expect(layout.weaponX).toBeGreaterThan(w / 2);

      // Swapped layout flips cleanly too
      ctrl.swapControls = true;
      const swapped = ctrl.getTouchLayout(w, h);
      assertLayoutClean(swapped, w, h);
      expect(swapped.joyCenterX).toBeGreaterThan(w / 2);
      expect(swapped.aimX).toBeLessThan(w / 2);
    }

    ctrl.destroy();
  });

  it('quick-tapping grenade throws immediately at standard quick range', () => {
    const { ctrl } = createTestController();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyG' }));
    ctrl.update(0.08, true);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyG' }));

    const thrown = ctrl.consumeGrenadeThrow();
    expect(thrown).not.toBeNull();
    expect(thrown?.distance).toBe(GRENADE_CONFIG.quickThrowRange);
    expect(thrown?.fuse).toBe(GRENADE_CONFIG.quickFuseTime);
    ctrl.destroy();
  });

  it('holding grenade enters cook mode, extends range, and auto-throws safely before overcooking', () => {
    const { ctrl } = createTestController();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyG' }));

    // Hold partway through cook
    ctrl.update(0.8, true);
    const midCook = ctrl.getGrenadeCookState();
    expect(midCook.cooking).toBe(true);
    expect(midCook.throwDistance).toBeGreaterThan(GRENADE_CONFIG.minCookRange);
    expect(ctrl.consumeGrenadeThrow()).toBeNull();

    // Hold past max cook duration -> must auto-throw safely!
    ctrl.update(1.5, true);
    const autoThrown = ctrl.consumeGrenadeThrow();
    expect(autoThrown).not.toBeNull();
    expect(autoThrown?.fuse).toBeCloseTo(GRENADE_CONFIG.autoThrowFuseLeft, 2);

    // Releasing key after auto-throw should NOT double-throw a second grenade
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyG' }));
    expect(ctrl.consumeGrenadeThrow()).toBeNull();
    ctrl.destroy();
  });

  it('persists moved control positions in session cookie for future games and resets cleanly', () => {
    document.cookie = 'sf_controls=; path=/; max-age=0';
    const { ctrl: ctrl1 } = createTestController();
    ctrl1.setCustomPosition('joy', 0.3, 0.7);
    ctrl1.setCustomPosition('aim', 0.72, 0.68);
    ctrl1.destroy();

    // New InputController instance (simulating a future game in the same session) loads saved positions!
    const { ctrl: ctrl2 } = createTestController();
    const layout = ctrl2.getTouchLayout(1000, 500);
    expect(layout.joyCenterX).toBe(300);
    expect(layout.joyCenterY).toBe(350);
    expect(layout.aimX).toBe(720);
    expect(layout.aimY).toBe(340);

    ctrl2.resetCustomPositions();
    expect(ctrl2.getCustomPositions()).toBeNull();
    ctrl2.destroy();
  });
});
