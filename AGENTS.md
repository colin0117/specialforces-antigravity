# AGENTS.md — Special Forces

Guide for AI coding agents and contributors working in this repository.

## Project Overview
**Special Forces** is a responsive (portrait & landscape, fullscreen-capable) top-down 2D arcade shooter built with **pure HTML5 Canvas + Vite + TypeScript + Web Audio API** in a clean modern cel-shaded vector visual style.

## Architecture Map
- `src/main.ts` — App mount, wires `GameEngine` and `UIManager`, exposes read-only `window.__SF_TEST__` hook for E2E tests.
- `src/game/types.ts` — Shared TypeScript interfaces for classes, weapons, pickups, upgrades, entities, levels, and screen states.
- `src/game/config.ts` — Balanced constants for Soldier Classes (`grunt`, `commando`, `medic`), Weapons (`pistol`, `smg`, `assault`, `sniper`, `rocket`), Upgrades, Power-ups, Grenades, and Scoring.
- `src/game/levels.ts` — Data-driven mission definitions:
  1. **Jungle Outpost** (`jungle`, `eliminate_all`)
  2. **Desert Stronghold** (`desert`, `rescue_hostage`)
  3. **Besieged City** (`city`, `defeat_boss` — Ironclad Command Tank)
  4. **Defend the Flag** (`hill`, `defend_waves` — 4 allies, destructible hilltop walls, 4 waves + wall-destroying siege tanks, instant fail if any enemy reaches `flagPosition`)
- `src/game/engine.ts` — Core 60 FPS simulation, collision, AI, wave manager, weapon arsenal, grenade physics, explosion propagation, and the Mission Complete → Emblem → Helicopter Extraction cutscene. Exposes deterministic `step(dt)` and `getSnapshot()` for headless tests.
- `src/game/renderer.ts` — Pure Canvas 2D cel-shaded vector renderer (terrain, pickups, overhead player HP bar, single active power-up decreasing pie-chart circle, aim sight line, radar minimap, translucent touch controls, extraction helicopter, emblems).
- `src/game/controls.ts` — Multi-touch pointer + keyboard controller. Default layout: Movement Joystick on **left**; Aim Scope, Weapon Cycle, and Grenade on **right**. Supports interactive drag-to-move customization (`isCustomizing`).
- `src/game/storage.ts` — Persistence helpers.
- `src/game/audio.ts` — Procedural Web Audio API sound effects (zero external audio files).
- `src/ui.ts` & `src/styles.css` — Overlay modals (Soldier Select with SVG gun icons, Mission Select with biome watermark SVGs, Settings Cog menu, Barracks Commendation Upgrades, Debrief, Game Over).

## Key Design Invariants (Do Not Break)
1. **Session Cookies for High Score & Moved Controls:** `sf_highscore` and `sf_controls` in `src/game/storage.ts` MUST remain **session cookies** (no `expires` / `max-age`) unless explicitly changed by the user.
2. **Keep Simulation Decoupled & Steppable:** `GameEngine.step(dt)` must run deterministically without `requestAnimationFrame` so Vitest headless tests stay fast and flake-free.
3. **Controls & Aiming:**
   - Movement & aiming are unrestricted **360°**.
   - Rotating the **Aim Scope** aims independently of movement; weapons **fire automatically** when an enemy enters the unobstructed line of fire (within active weapon range).
   - Picked-up guns are kept in `ownedWeapons` alongside infinite Pistol and cycled in a loop via the Weapon Cycle button (`Q` / `E` / `Tab`).
   - Grenades quick-tap to throw and long-press to cook with a dotted flight-path arc, **auto-throwing safely** before overcooking.
4. **Power-Ups & Classes:**
   - Only **one** timed power-up (`shield` blue, `auto_shoot` gold, `auto_aim` purple) can be active at a time, rendered as a solid **decreasing pie-chart circle** around the soldier.
   - **Medic** has roughly half health (`55 HP`), passive auto-heal, and every **Medkit** restores **100% full health**.
5. **Explosions & Destructibles:**
   - Explosions damage **both enemies and allies** (player, wingmen, K9 dog).
   - Barrels, cars, and lorries display progressive damage flames that grow larger before detonating; always snapshot obstacle arrays before splicing during chain explosions.
6. **Visual Style:** Clean modern cel-shaded vector art (bold dark ink outlines `#19221c`, high-contrast flat shapes, free-form ground icons for blue Shield, Ally Helmet, and red Cross Medkit).

## Verification & Release Gate
Before finishing any task, always run the full gate:
```bash
npm run test:all
```
This runs:
1. `npm test` — Vitest unit, level-integrity, touch-layout, storage, and headless simulation tests (`tests/unit/`).
2. `npm run test:e2e` — Playwright Chrome E2E tests across landscape & portrait (`tests/e2e/`).
3. `npm run build` — `tsc && vite build`.

Whenever adding a new level, weapon, enemy, or gameplay rule, add or update matching tests in `tests/unit/` (and `tests/e2e/` for UI flows).
