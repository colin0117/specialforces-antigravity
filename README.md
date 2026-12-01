# Special Forces

A responsive, top-down 2D arcade shooter inspired by 1980s *Commando*, built with pure HTML5 Canvas, TypeScript, Vite, and procedural Web Audio API sound effects.

Playable in **portrait or landscape** on mobile and desktop browsers, with **Fullscreen** support and movable touch controls.

## Features
- **3 Playable Soldier Classes:**
  - **Grunt** — Heavy HP, high ammo/grenade capacity, slower stride, starts with Assault Rifle.
  - **Commando** — Balanced frontline specialist, starts with SMG.
  - **Medic** — Fast runner with passive auto-heal and half health, where every Medkit restores 100% full health.
- **4 Missions & Biomes:**
  1. **Jungle Outpost** — Clear all hostiles across rivers, bridges, and bunkers.
  2. **Desert Stronghold** — Free the hostage and escort them to the extraction helipad.
  3. **Besieged City** — Destroy the Ironclad Command Tank boss.
  4. **Defend the Flag** — Hold a circular fortified hilltop base with 4 allies against 4 escalating waves and wall-destroying siege tanks (mission fails if any enemy reaches the flag).
- **Weapons, Pickups & Companions:**
  - Cycle through your full arsenal (**Pistol**, **SMG**, **Assault Rifle**, **Sniper Rifle**, **Rocket Launcher**) with distinct ranges and separate ammo pools.
  - Single-slot timed power-ups rendered as decreasing pie-chart circles (**Blue Shield**, **Gold Auto-Fire**, **Purple Auto-Aim**), plus **Wingman Allies** and a **K9 War Dog**.
  - Destructible cover plus **explosive barrels, cars, and lorries** with progressive damage flames.
- **Commendations & Scoring:**
  - Earn **Medals** on mission completion to spend on Barracks upgrades between missions.
  - Session high score (`sf_highscore`) and custom moved touch-control positions (`sf_controls`) are stored in browser **session cookies**.

## Controls
- **Touch:**
  - **Bottom-Left:** 360° Movement Joystick.
  - **Bottom-Right:** **Aim Scope** (drag to rotate gun; fires automatically when an enemy enters your sights, tap for manual shot), **Weapon Cycle** button above it, and **Grenade** button (tap to lob, hold to cook with dotted flight arc & safe auto-throw).
  - Tap the top-left **⚙ Settings Cog** to mute, abandon game, or **Move Controls** anywhere on screen.
- **Keyboard:**
  - `WASD` / Arrow keys — Move
  - `I J K L` — Rotate aim independently
  - `Q` / `E` / `Tab` — Cycle weapons
  - `Space` — Manual shot
  - `G` / `Shift` — Tap or hold-cook grenade
  - `F` — Fullscreen • `M` — Mute • `P` / `Esc` — Settings

## Development & Testing
```bash
npm install
npm run dev       # Start local dev server (http://localhost:5173)
npm test          # Run Vitest unit & headless simulation tests
npm run test:e2e  # Run Playwright browser E2E tests (Chrome)
npm run build     # Typecheck (tsc) and build production bundle
npm run test:all  # Full release gate: Vitest + Playwright + Build
```
