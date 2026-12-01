import { GRENADE_CONFIG } from './config';
import {
  clearSessionControlPositions,
  getSessionControlPositions,
  saveSessionControlPositions
} from './storage';
import { ControlId, CustomControlPositions } from './types';

export interface HudButtonRect {
  id: 'fullscreen' | 'mute' | 'pause';
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TouchLayout {
  joyCenterX: number;
  joyCenterY: number;
  joyRadius: number;
  joyKnobRadius: number;
  aimX: number;
  aimY: number;
  aimRadius: number;
  aimKnobRadius: number;
  grenadeX: number;
  grenadeY: number;
  grenadeRadius: number;
  weaponX: number;
  weaponY: number;
  weaponRadius: number;
}

export interface GrenadeCookState {
  active: boolean;
  cooking: boolean;
  heldTime: number;
  fuseRemaining: number;
  throwDistance: number;
}

export class InputController {
  private canvas: HTMLCanvasElement;
  private keys = new Set<string>();

  // Movement Joystick (default bottom-right)
  private joyPointerId: number | null = null;
  private joyOriginX = 0;
  private joyOriginY = 0;
  private joyCurrX = 0;
  private joyCurrY = 0;
  private joyVecX = 0;
  private joyVecY = 0;

  // Aim Scope Stick (default bottom-left) — rotates gun 360°
  private aimPointerId: number | null = null;
  private aimOriginX = 0;
  private aimOriginY = 0;
  private aimCurrX = 0;
  private aimCurrY = 0;
  private aimVecX = 0;
  private aimVecY = 0;
  private aimDragged = false;
  private pendingManualShot = false;

  // Weapon Cycle button
  private weaponBtnFlash = 0;
  private pendingWeaponCycle = false;

  // Grenade button
  private grenadePointerId: number | null = null;
  private grenadeKeyDown = false;
  private grenadeHeldTime = 0;
  private grenadeTriggeredAutoThrow = false;
  private pendingGrenadeThrow: { distance: number; fuse: number } | null = null;

  public swapControls = false;
  public showTouchControls = true;
  public isCustomizing = false;
  public hudButtons: HudButtonRect[] = [];

  private customPositions: CustomControlPositions | null = null;
  private dragControlId: ControlId | null = null;
  private dragPointerId: number | null = null;

  private onHudButton: (id: HudButtonRect['id']) => void;
  private onAnyInteraction: () => void;

  constructor(
    canvas: HTMLCanvasElement,
    onHudButton: (id: HudButtonRect['id']) => void,
    onAnyInteraction: () => void
  ) {
    this.canvas = canvas;
    this.onHudButton = onHudButton;
    this.onAnyInteraction = onAnyInteraction;
    this.customPositions = getSessionControlPositions();
    this.bindEvents();
  }

  public getCustomPositions(): CustomControlPositions | null {
    return this.customPositions ? { ...this.customPositions } : null;
  }

  public getDraggingControlId(): ControlId | null {
    return this.dragControlId;
  }

  public setCustomPosition(id: ControlId, normX: number, normY: number): void {
    const next: CustomControlPositions = { ...(this.customPositions ?? {}) };
    next[id] = {
      x: Math.max(0.05, Math.min(0.95, normX)),
      y: Math.max(0.1, Math.min(0.94, normY))
    };
    this.customPositions = next;
    saveSessionControlPositions(next);
  }

  public resetCustomPositions(): void {
    this.customPositions = null;
    clearSessionControlPositions();
  }

  public getTouchLayout(viewW: number, viewH: number): TouchLayout {
    const minSide = Math.min(viewW, viewH);
    const isNarrow = viewW < 520;
    const scale = Math.max(0.74, Math.min(1.08, minSide / 580));
    const joyRadius = Math.round(54 * scale);
    const aimRadius = Math.round(45 * scale);
    const grenadeRadius = Math.round(37 * scale);
    const weaponRadius = Math.round(31 * scale);
    const btnGap = Math.round((isNarrow ? 14 : 22) * scale);

    // Pull touch controls comfortably inward from screen bezels & bottom edge for easy thumb reach
    const padX = isNarrow
      ? Math.round(Math.max(28, viewW * 0.075))
      : Math.round(Math.min(115, Math.max(54, viewW * 0.08)));
    const padY = Math.round(Math.min(100, Math.max(48, viewH * 0.095)));

    const rightJoyX = viewW - padX - joyRadius;
    const leftJoyX = padX + joyRadius;
    const joyY = viewH - padY - joyRadius;
    const aimY = viewH - padY - aimRadius - 4;
    const grenY = viewH - padY - grenadeRadius - 8;
    const weaponY = aimY - aimRadius - weaponRadius - Math.round(14 * scale);

    let base: TouchLayout;
    if (!this.swapControls) {
      // Default layout: Movement Joystick on LEFT; Aim Scope, Weapon Cycle & Grenade on RIGHT
      const aimX = viewW - padX - aimRadius;
      base = {
        joyCenterX: leftJoyX,
        joyCenterY: joyY,
        joyRadius,
        joyKnobRadius: Math.round(23 * scale),
        aimX,
        aimY,
        aimRadius,
        aimKnobRadius: Math.round(19 * scale),
        grenadeX: aimX - aimRadius - grenadeRadius - btnGap,
        grenadeY: grenY,
        grenadeRadius,
        weaponX: aimX,
        weaponY,
        weaponRadius
      };
    } else {
      // Swapped layout: Movement Joystick on RIGHT; Aim Scope, Weapon Cycle & Grenade on LEFT
      const aimX = padX + aimRadius;
      base = {
        joyCenterX: rightJoyX,
        joyCenterY: joyY,
        joyRadius,
        joyKnobRadius: Math.round(23 * scale),
        aimX,
        aimY,
        aimRadius,
        aimKnobRadius: Math.round(19 * scale),
        grenadeX: aimX + aimRadius + grenadeRadius + btnGap,
        grenadeY: grenY,
        grenadeRadius,
        weaponX: aimX,
        weaponY,
        weaponRadius
      };
    }

    // Apply any user-moved custom positions from session cookie (clamped safely inside viewport)
    if (this.customPositions) {
      const clampX = (nx: number, r: number) => Math.max(r + 12, Math.min(viewW - r - 12, nx * viewW));
      const clampY = (ny: number, r: number) => Math.max(r + 16, Math.min(viewH - r - 12, ny * viewH));
      if (this.customPositions.joy) {
        base.joyCenterX = Math.round(clampX(this.customPositions.joy.x, base.joyRadius));
        base.joyCenterY = Math.round(clampY(this.customPositions.joy.y, base.joyRadius));
      }
      if (this.customPositions.aim) {
        base.aimX = Math.round(clampX(this.customPositions.aim.x, base.aimRadius));
        base.aimY = Math.round(clampY(this.customPositions.aim.y, base.aimRadius));
      }
      if (this.customPositions.grenade) {
        base.grenadeX = Math.round(clampX(this.customPositions.grenade.x, base.grenadeRadius));
        base.grenadeY = Math.round(clampY(this.customPositions.grenade.y, base.grenadeRadius));
      }
      if (this.customPositions.weapon) {
        base.weaponX = Math.round(clampX(this.customPositions.weapon.x, base.weaponRadius));
        base.weaponY = Math.round(clampY(this.customPositions.weapon.y, base.weaponRadius));
      }
    }

    return base;
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.resetAll);

    this.canvas.addEventListener('pointerdown', this.handlePointerDown, { passive: false });
    window.addEventListener('pointermove', this.handlePointerMove, { passive: false });
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
  }

  public destroy(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.resetAll);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
  }

  public resetAll = (): void => {
    this.keys.clear();
    this.joyPointerId = null;
    this.joyVecX = 0;
    this.joyVecY = 0;
    this.aimPointerId = null;
    this.aimVecX = 0;
    this.aimVecY = 0;
    this.aimDragged = false;
    this.pendingManualShot = false;
    this.pendingWeaponCycle = false;
    this.grenadePointerId = null;
    this.grenadeKeyDown = false;
    this.grenadeHeldTime = 0;
    this.grenadeTriggeredAutoThrow = false;
    this.pendingGrenadeThrow = null;
    this.dragControlId = null;
    this.dragPointerId = null;
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
      e.preventDefault();
    }
    this.onAnyInteraction();
    this.keys.add(e.code);

    if ((e.code === 'KeyG' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !this.grenadeKeyDown) {
      this.grenadeKeyDown = true;
      this.grenadeHeldTime = 0;
      this.grenadeTriggeredAutoThrow = false;
    }

    if ((e.code === 'KeyQ' || e.code === 'KeyE' || e.code === 'Tab') && !e.repeat) {
      this.pendingWeaponCycle = true;
      this.weaponBtnFlash = 0.2;
    }

    if (e.code === 'KeyF' && !e.repeat) {
      this.onHudButton('fullscreen');
    } else if (e.code === 'KeyM' && !e.repeat) {
      this.onHudButton('mute');
    } else if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) {
      this.onHudButton('pause');
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.code === 'KeyG' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      if (this.grenadeKeyDown && !this.grenadeTriggeredAutoThrow) {
        this.releaseGrenade();
      }
      this.grenadeKeyDown = false;
      this.grenadeHeldTime = 0;
      this.grenadeTriggeredAutoThrow = false;
    }
  };

  private getCanvasPoint(e: PointerEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  }

  private handlePointerDown = (e: PointerEvent): void => {
    e.preventDefault();
    this.onAnyInteraction();
    const { x, y } = this.getCanvasPoint(e);
    const rect = this.canvas.getBoundingClientRect();

    const layout = this.getTouchLayout(rect.width, rect.height);

    // Move Controls Customization Mode: grab & drag any of the 4 controls!
    if (this.isCustomizing) {
      const targets: { id: ControlId; x: number; y: number; r: number }[] = [
        { id: 'weapon', x: layout.weaponX, y: layout.weaponY, r: layout.weaponRadius },
        { id: 'grenade', x: layout.grenadeX, y: layout.grenadeY, r: layout.grenadeRadius },
        { id: 'aim', x: layout.aimX, y: layout.aimY, r: layout.aimRadius },
        { id: 'joy', x: layout.joyCenterX, y: layout.joyCenterY, r: layout.joyRadius }
      ];
      for (const t of targets) {
        if (Math.hypot(x - t.x, y - t.y) <= t.r * 1.28) {
          this.dragControlId = t.id;
          this.dragPointerId = e.pointerId;
          this.setCustomPosition(t.id, x / Math.max(1, rect.width), y / Math.max(1, rect.height));
          return;
        }
      }
      return;
    }

    // Check top-left HUD buttons first
    for (const btn of this.hudButtons) {
      if (x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h) {
        this.onHudButton(btn.id);
        return;
      }
    }

    // Check Weapon Cycle button
    const distWeapon = Math.hypot(x - layout.weaponX, y - layout.weaponY);
    if (distWeapon <= layout.weaponRadius * 1.32) {
      this.pendingWeaponCycle = true;
      this.weaponBtnFlash = 0.22;
      return;
    }

    // Check Grenade button
    const distGren = Math.hypot(x - layout.grenadeX, y - layout.grenadeY);
    if (distGren <= layout.grenadeRadius * 1.32 && this.grenadePointerId === null) {
      this.grenadePointerId = e.pointerId;
      this.grenadeHeldTime = 0;
      this.grenadeTriggeredAutoThrow = false;
      return;
    }

    // Check Aim Scope Stick (generous hit zone on aim side)
    const distAim = Math.hypot(x - layout.aimX, y - layout.aimY);
    if (distAim <= layout.aimRadius * 1.55 && this.aimPointerId === null) {
      this.aimPointerId = e.pointerId;
      this.aimOriginX = layout.aimX;
      this.aimOriginY = layout.aimY;
      this.aimCurrX = x;
      this.aimCurrY = y;
      this.aimDragged = false;
      this.updateAimVector(layout.aimRadius);
      return;
    }

    // Check Movement Virtual Joystick (generous touch zone on the movement half)
    const distJoy = Math.hypot(x - layout.joyCenterX, y - layout.joyCenterY);
    const onJoyHalf = this.swapControls ? x > rect.width * 0.52 : x < rect.width * 0.48;
    if ((distJoy <= layout.joyRadius * 1.85 || (onJoyHalf && y > rect.height * 0.38)) && this.joyPointerId === null) {
      this.joyPointerId = e.pointerId;
      if (distJoy <= layout.joyRadius * 1.15) {
        this.joyOriginX = layout.joyCenterX;
        this.joyOriginY = layout.joyCenterY;
      } else {
        this.joyOriginX = x;
        this.joyOriginY = y;
      }
      this.joyCurrX = x;
      this.joyCurrY = y;
      this.updateJoyVector(layout.joyRadius);
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    const rect = this.canvas.getBoundingClientRect();

    if (this.isCustomizing && e.pointerId === this.dragPointerId && this.dragControlId) {
      e.preventDefault();
      const { x, y } = this.getCanvasPoint(e);
      this.setCustomPosition(
        this.dragControlId,
        x / Math.max(1, rect.width),
        y / Math.max(1, rect.height)
      );
      return;
    }

    const layout = this.getTouchLayout(rect.width, rect.height);

    if (e.pointerId === this.joyPointerId) {
      e.preventDefault();
      const { x, y } = this.getCanvasPoint(e);
      this.joyCurrX = x;
      this.joyCurrY = y;
      this.updateJoyVector(layout.joyRadius);
    } else if (e.pointerId === this.aimPointerId) {
      e.preventDefault();
      const { x, y } = this.getCanvasPoint(e);
      this.aimCurrX = x;
      this.aimCurrY = y;
      this.updateAimVector(layout.aimRadius);
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (e.pointerId === this.dragPointerId) {
      this.dragPointerId = null;
      this.dragControlId = null;
      return;
    }
    if (e.pointerId === this.joyPointerId) {
      this.joyPointerId = null;
      this.joyVecX = 0;
      this.joyVecY = 0;
    }
    if (e.pointerId === this.aimPointerId) {
      // Quick tap on the Aim Scope without dragging triggers a manual shot (handy for barrels/vehicles!)
      if (!this.aimDragged) {
        this.pendingManualShot = true;
      }
      this.aimPointerId = null;
      this.aimVecX = 0;
      this.aimVecY = 0;
      this.aimDragged = false;
    }
    if (e.pointerId === this.grenadePointerId) {
      if (!this.grenadeTriggeredAutoThrow) {
        this.releaseGrenade();
      }
      this.grenadePointerId = null;
      this.grenadeHeldTime = 0;
      this.grenadeTriggeredAutoThrow = false;
    }
  };

  private updateJoyVector(maxRadius: number): void {
    const dx = this.joyCurrX - this.joyOriginX;
    const dy = this.joyCurrY - this.joyOriginY;
    const dist = Math.hypot(dx, dy);
    if (dist < 8) {
      this.joyVecX = 0;
      this.joyVecY = 0;
      return;
    }
    const clamped = Math.min(dist, maxRadius);
    const ratio = clamped / maxRadius;
    this.joyVecX = (dx / dist) * ratio;
    this.joyVecY = (dy / dist) * ratio;
  }

  private updateAimVector(maxRadius: number): void {
    const dx = this.aimCurrX - this.aimOriginX;
    const dy = this.aimCurrY - this.aimOriginY;
    const dist = Math.hypot(dx, dy);
    if (dist < 7) {
      this.aimVecX = 0;
      this.aimVecY = 0;
      return;
    }
    this.aimDragged = true;
    const clamped = Math.min(dist, maxRadius);
    const ratio = clamped / maxRadius;
    this.aimVecX = (dx / dist) * ratio;
    this.aimVecY = (dy / dist) * ratio;
  }

  private releaseGrenade(): void {
    if (this.grenadeHeldTime < GRENADE_CONFIG.quickTapThreshold) {
      this.pendingGrenadeThrow = {
        distance: GRENADE_CONFIG.quickThrowRange,
        fuse: GRENADE_CONFIG.quickFuseTime
      };
      return;
    }
    const state = this.getGrenadeCookState();
    this.pendingGrenadeThrow = {
      distance: state.throwDistance,
      fuse: Math.max(GRENADE_CONFIG.autoThrowFuseLeft, state.fuseRemaining)
    };
  }

  public update(dt: number, hasGrenades: boolean): void {
    this.weaponBtnFlash = Math.max(0, this.weaponBtnFlash - dt);

    const isHolding = (this.grenadePointerId !== null || this.grenadeKeyDown) && !this.grenadeTriggeredAutoThrow;
    if (isHolding && hasGrenades) {
      this.grenadeHeldTime += dt;
      const fuseLeft = GRENADE_CONFIG.maxCookTime - this.grenadeHeldTime;
      if (fuseLeft <= GRENADE_CONFIG.autoThrowFuseLeft) {
        const state = this.getGrenadeCookState();
        this.pendingGrenadeThrow = {
          distance: state.throwDistance,
          fuse: GRENADE_CONFIG.autoThrowFuseLeft
        };
        this.grenadeTriggeredAutoThrow = true;
      }
    } else if (!isHolding) {
      this.grenadeHeldTime = 0;
    }
  }

  public consumeGrenadeThrow(): { distance: number; fuse: number } | null {
    const next = this.pendingGrenadeThrow;
    this.pendingGrenadeThrow = null;
    return next;
  }

  public consumeWeaponCycle(): boolean {
    if (!this.pendingWeaponCycle) return false;
    this.pendingWeaponCycle = false;
    return true;
  }

  public consumeManualShot(): boolean {
    if (!this.pendingManualShot) return false;
    this.pendingManualShot = false;
    return true;
  }

  public getWeaponButtonFlash(): number {
    return this.weaponBtnFlash;
  }

  public getGrenadeCookState(): GrenadeCookState {
    const active = (this.grenadePointerId !== null || this.grenadeKeyDown) && !this.grenadeTriggeredAutoThrow;
    const cooking = active && this.grenadeHeldTime >= GRENADE_CONFIG.quickTapThreshold;
    const cookProgress = Math.min(
      1,
      Math.max(
        0,
        (this.grenadeHeldTime - GRENADE_CONFIG.quickTapThreshold) /
          (GRENADE_CONFIG.maxCookTime - GRENADE_CONFIG.quickTapThreshold - GRENADE_CONFIG.autoThrowFuseLeft)
      )
    );
    const throwDistance =
      GRENADE_CONFIG.minCookRange + (GRENADE_CONFIG.maxCookRange - GRENADE_CONFIG.minCookRange) * cookProgress;
    const fuseRemaining = Math.max(
      GRENADE_CONFIG.autoThrowFuseLeft,
      GRENADE_CONFIG.maxCookTime - this.grenadeHeldTime
    );
    return {
      active,
      cooking,
      heldTime: this.grenadeHeldTime,
      fuseRemaining,
      throwDistance
    };
  }

  public getMoveVector(): { x: number; y: number } {
    let kx = 0;
    let ky = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) ky -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) ky += 1;

    if (kx !== 0 || ky !== 0) {
      const len = Math.hypot(kx, ky);
      return { x: kx / len, y: ky / len };
    }

    return { x: this.joyVecX, y: this.joyVecY };
  }

  /**
   * Returns aim vector when the player is actively rotating the Aim Scope stick (or IJKL keys).
   */
  public getAimVector(): { x: number; y: number } {
    let ax = 0;
    let ay = 0;
    if (this.keys.has('KeyJ')) ax -= 1;
    if (this.keys.has('KeyL')) ax += 1;
    if (this.keys.has('KeyI')) ay -= 1;
    if (this.keys.has('KeyK')) ay += 1;
    if (ax !== 0 || ay !== 0) {
      const len = Math.hypot(ax, ay);
      return { x: ax / len, y: ay / len };
    }
    return { x: this.aimVecX, y: this.aimVecY };
  }

  public isAimingManually(): boolean {
    const v = this.getAimVector();
    return Math.hypot(v.x, v.y) > 0.05;
  }

  public isManualFirePressed(): boolean {
    return this.keys.has('Space') || this.keys.has('Enter');
  }

  public isGrenadeButtonPressed(): boolean {
    return this.grenadePointerId !== null || this.grenadeKeyDown;
  }

  public getJoystickVisualState(layout: TouchLayout): {
    active: boolean;
    baseX: number;
    baseY: number;
    knobX: number;
    knobY: number;
  } {
    if (this.joyPointerId === null) {
      return {
        active: false,
        baseX: layout.joyCenterX,
        baseY: layout.joyCenterY,
        knobX: layout.joyCenterX,
        knobY: layout.joyCenterY
      };
    }
    const dx = this.joyCurrX - this.joyOriginX;
    const dy = this.joyCurrY - this.joyOriginY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, layout.joyRadius * 0.72);
    const angle = Math.atan2(dy, dx);
    return {
      active: true,
      baseX: this.joyOriginX,
      baseY: this.joyOriginY,
      knobX: this.joyOriginX + (dist > 1 ? Math.cos(angle) * clamped : 0),
      knobY: this.joyOriginY + (dist > 1 ? Math.sin(angle) * clamped : 0)
    };
  }

  public getAimVisualState(layout: TouchLayout): {
    active: boolean;
    baseX: number;
    baseY: number;
    knobX: number;
    knobY: number;
  } {
    if (this.aimPointerId === null) {
      return {
        active: false,
        baseX: layout.aimX,
        baseY: layout.aimY,
        knobX: layout.aimX,
        knobY: layout.aimY
      };
    }
    const dx = this.aimCurrX - this.aimOriginX;
    const dy = this.aimCurrY - this.aimOriginY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, layout.aimRadius * 0.68);
    const angle = Math.atan2(dy, dx);
    return {
      active: true,
      baseX: this.aimOriginX,
      baseY: this.aimOriginY,
      knobX: this.aimOriginX + (dist > 1 ? Math.cos(angle) * clamped : 0),
      knobY: this.aimOriginY + (dist > 1 ? Math.sin(angle) * clamped : 0)
    };
  }
}
