import { SOLDIER_CLASSES, UPGRADES, WEAPONS } from './game/config';
import { GameEngine } from './game/engine';
import { LEVELS } from './game/levels';
import { BiomeId, ScreenMode, SoldierClassId, UpgradeId, WeaponId } from './game/types';

function renderBiomeWatermarkSvg(biome: BiomeId): string {
  if (biome === 'jungle') {
    // Stylized palm trees silhouette watermark
    return `<svg class="mission-watermark" viewBox="0 0 120 100" aria-hidden="true">
      <g fill="#59e07a">
        <path d="M44 96 Q48 68 42 42 L50 42 Q55 68 52 96 Z"/>
        <path d="M46 44 Q24 26 10 38 Q26 36 44 48 Z"/>
        <path d="M46 42 Q26 14 18 20 Q34 26 46 45 Z"/>
        <path d="M48 42 Q56 14 76 18 Q58 26 49 45 Z"/>
        <path d="M48 45 Q74 30 88 44 Q70 40 48 49 Z"/>
        <path d="M86 96 Q84 74 88 54 L94 54 Q91 74 94 96 Z"/>
        <path d="M90 56 Q72 44 62 52 Q76 52 88 59 Z"/>
        <path d="M91 54 Q96 34 112 38 Q98 44 92 57 Z"/>
        <path d="M92 57 Q108 48 118 58 Q104 56 92 60 Z"/>
      </g>
    </svg>`;
  }
  if (biome === 'desert') {
    // Stylized desert sun, dunes, mesa & cactus watermark
    return `<svg class="mission-watermark" viewBox="0 0 120 100" aria-hidden="true">
      <g fill="#f7c454">
        <circle cx="88" cy="24" r="14"/>
        <path d="M6 88 L22 52 L54 52 L66 88 Z"/>
        <path d="M0 96 Q36 74 74 84 Q100 90 120 78 L120 100 L0 100 Z"/>
        <rect x="86" y="48" width="8" height="34" rx="4"/>
        <path d="M86 64 L76 64 L76 54" fill="none" stroke="#f7c454" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M94 60 L104 60 L104 50" fill="none" stroke="#f7c454" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
    </svg>`;
  }
  if (biome === 'city') {
    // Stylized skyscrapers skyline watermark
    return `<svg class="mission-watermark" viewBox="0 0 120 100" aria-hidden="true">
      <g fill="#8ecbff">
        <rect x="10" y="46" width="24" height="54" rx="2"/>
        <rect x="38" y="18" width="28" height="82" rx="2"/>
        <rect x="49" y="6" width="6" height="14"/>
        <rect x="70" y="34" width="22" height="66" rx="2"/>
        <rect x="95" y="54" width="20" height="46" rx="2"/>
        <g fill="#121c17" opacity="0.65">
          <rect x="44" y="26" width="5" height="6"/><rect x="55" y="26" width="5" height="6"/>
          <rect x="44" y="38" width="5" height="6"/><rect x="55" y="38" width="5" height="6"/>
          <rect x="44" y="50" width="5" height="6"/><rect x="55" y="50" width="5" height="6"/>
          <rect x="44" y="62" width="5" height="6"/><rect x="55" y="62" width="5" height="6"/>
          <rect x="75" y="42" width="4" height="6"/><rect x="83" y="42" width="4" height="6"/>
          <rect x="75" y="54" width="4" height="6"/><rect x="83" y="54" width="4" height="6"/>
          <rect x="15" y="54" width="5" height="6"/><rect x="24" y="54" width="5" height="6"/>
        </g>
      </g>
    </svg>`;
  }
  // Hill / Defend the Flag: waving flag on a fortified hilltop!
  return `<svg class="mission-watermark" viewBox="0 0 120 100" aria-hidden="true">
    <g fill="#a4f57f">
      <path d="M6 98 Q60 54 114 98 Z"/>
      <rect x="54" y="14" width="6" height="62" rx="3"/>
      <circle cx="57" cy="12" r="5"/>
      <path d="M60 16 Q82 10 104 20 L104 46 Q82 36 60 42 Z"/>
      <polygon points="82,22 84.5,28 91,28.5 86,32.5 87.5,39 82,35.5 76.5,39 78,32.5 73,28.5 79.5,28" fill="#121c17" opacity="0.6"/>
    </g>
  </svg>`;
}

function renderWeaponSvg(weapon: WeaponId): string {
  // Matches the exact in-game vector silhouettes drawn on the canvas!
  if (weapon === 'pistol') {
    return `<svg viewBox="-26 -14 52 28" aria-label="Pistol">
      <rect x="-12" y="-7" width="24" height="7" rx="2" fill="#ffffff" stroke="#151e18" stroke-width="1.6"/>
      <polygon points="-10,0 -3,0 -5,12 -12,12" fill="#ffffff" stroke="#151e18" stroke-width="1.6"/>
      <rect x="8" y="-9.5" width="3" height="2.5" fill="#ffffff"/>
    </svg>`;
  }
  if (weapon === 'smg') {
    return `<svg viewBox="-26 -14 52 28" aria-label="SMG">
      <rect x="-18" y="-6" width="28" height="7" rx="2" fill="#ffffff" stroke="#151e18" stroke-width="1.6"/>
      <rect x="10" y="-4.5" width="9" height="3.5" fill="#ffffff" stroke="#151e18" stroke-width="1.2"/>
      <rect x="0" y="1" width="4.5" height="12.5" fill="#ffffff" stroke="#151e18" stroke-width="1.4"/>
      <rect x="-13" y="1" width="5.5" height="10" fill="#ffffff" stroke="#151e18" stroke-width="1.4"/>
    </svg>`;
  }
  // Assault Rifle (default)
  return `<svg viewBox="-26 -14 52 28" aria-label="Assault Rifle">
    <polygon points="-23,-5 -12,-5 -12,2 -23,5" fill="#ffffff" stroke="#151e18" stroke-width="1.5"/>
    <rect x="-12" y="-6" width="25" height="7" rx="2" fill="#ffffff" stroke="#151e18" stroke-width="1.5"/>
    <rect x="-7" y="-9.5" width="12" height="3.5" fill="#ffffff"/>
    <rect x="13" y="-4.5" width="11" height="3.2" fill="#ffffff"/>
    <polygon points="1,1 6,1 8,12 3,12" fill="#ffffff" stroke="#151e18" stroke-width="1.4"/>
    <rect x="-9" y="1" width="5" height="9" fill="#ffffff"/>
  </svg>`;
}

export class UIManager {
  private container: HTMLElement;
  private engine: GameEngine;
  private selectedClass: SoldierClassId = 'commando';

  constructor(container: HTMLElement, engine: GameEngine) {
    this.container = container;
    this.engine = engine;
  }

  public showToast(message: string): void {
    const existing = document.querySelector('.toast');
    existing?.remove();
    const div = document.createElement('div');
    div.className = 'toast';
    div.textContent = message;
    document.body.appendChild(div);
    window.setTimeout(() => div.remove(), 3400);
  }

  public render(screen: ScreenMode): void {
    if (screen === 'playing') {
      this.container.classList.remove('active');
      this.container.innerHTML = '';
      return;
    }

    if (screen === 'customize_controls') {
      // Keep canvas interactive underneath so the user can drag controls directly!
      this.container.classList.remove('active');
      this.renderCustomizeControls();
      return;
    }

    this.container.classList.add('active');

    switch (screen) {
      case 'title':
        this.renderTitle();
        break;
      case 'mission_select':
        this.renderMissionSelect();
        break;
      case 'briefing':
        this.renderBriefing();
        break;
      case 'paused':
        this.renderPaused();
        break;
      case 'debrief':
        this.renderDebrief();
        break;
      case 'barracks':
        this.renderBarracks();
        break;
      case 'gameover':
        this.renderGameOver();
        break;
      case 'campaign_victory':
        this.renderCampaignVictory();
        break;
    }
  }

  private renderTitle(): void {
    const hi = this.engine.campaign.highScore;
    const classes: SoldierClassId[] = ['grunt', 'commando', 'medic'];

    const cardsHtml = classes
      .map((id) => {
        const c = SOLDIER_CLASSES[id];
        const selected = this.selectedClass === id ? 'selected' : '';
        const hpPct = Math.round((c.maxHp / 145) * 100);
        const spdPct = Math.round((c.speed / 230) * 100);
        const ammoPct = Math.round((c.ammoMultiplier / 1.6) * 100);
        const weaponSvg = renderWeaponSvg(c.startWeapon);
        const weaponTitle = WEAPONS[c.startWeapon].name;
        return `
          <button class="class-card ${selected}" data-class="${id}" type="button">
            <div class="class-header">
              <span class="class-name">${c.name}</span>
              <span class="class-weapon" title="${weaponTitle}">${weaponSvg}</span>
            </div>
            <p class="class-desc">${c.tagline}</p>
            <div class="stat-row">
              <span class="stat-label">Health</span>
              <div class="stat-bar"><div class="stat-fill" style="width:${hpPct}%;background:#3fe072"></div></div>
            </div>
            <div class="stat-row">
              <span class="stat-label">Speed</span>
              <div class="stat-bar"><div class="stat-fill" style="width:${spdPct}%;background:#50d4ff"></div></div>
            </div>
            <div class="stat-row">
              <span class="stat-label">Ammo</span>
              <div class="stat-bar"><div class="stat-fill" style="width:${ammoPct}%;background:#ffd447"></div></div>
            </div>
          </button>
        `;
      })
      .join('');

    this.container.innerHTML = `
      <div class="modal-card">
        <div class="top-bar">
          <div>
            <h1 class="game-title">Special Forces</h1>
            <p class="subtitle">Top-Down Arcade Shooter • ${LEVELS.length} Missions • Portrait & Landscape</p>
          </div>
          <div class="badge-row">
            <span class="pill gold">★ SESSION HIGH: ${hi.toLocaleString()}</span>
            <button class="btn secondary small" id="btn-fs" type="button">
              ${this.engine.isFullscreenActive() ? 'Exit Fullscreen' : '⛶ Fullscreen'}
            </button>
          </div>
        </div>

        <div class="section-label">Choose Your Soldier</div>
        <div class="class-grid">${cardsHtml}</div>

        <div class="controls-tip">
          <strong>Touch:</strong> Move with the <strong>left</strong> joystick. Rotate your gun freely with the <strong>right</strong> Aim Scope — your weapon <strong>fires automatically</strong> whenever an enemy is in your sights! Tap the <strong>Gun icon</strong> above it to cycle weapons, or tap/hold <strong>Grenade</strong> to lob or cook.<br />
          <strong>Keyboard:</strong> <code>WASD</code> / Arrows move • <code>IJKL</code> aim • <code>Q</code>/<code>Tab</code> cycle gun • <code>Space</code> manual shot • <code>G</code> grenade • <code>F</code> fullscreen.
        </div>

        <div class="btn-row">
          <button class="btn primary" id="btn-start" type="button">DEPLOY</button>
        </div>
      </div>
    `;

    this.container.querySelectorAll<HTMLButtonElement>('[data-class]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedClass = btn.dataset.class as SoldierClassId;
        this.renderTitle();
      });
    });

    this.container.querySelector('#btn-fs')?.addEventListener('click', () => {
      void this.engine.toggleFullscreen().then(() => this.renderTitle());
    });

    this.container.querySelector('#btn-start')?.addEventListener('click', () => {
      this.engine.startNewCampaign(this.selectedClass);
    });
  }

  private renderMissionSelect(): void {
    const camp = this.engine.campaign;
    const cls = SOLDIER_CLASSES[camp.soldierClass];

    const missionCardsHtml = LEVELS.map((lvl) => {
      const done = camp.completedLevels.includes(lvl.index);
      const biomeColor =
        lvl.biome === 'jungle'
          ? '#40e873'
          : lvl.biome === 'desert'
            ? '#f5b942'
            : lvl.biome === 'hill'
              ? '#9ef578'
              : '#7ac2ff';
      const watermark = renderBiomeWatermarkSvg(lvl.biome);
      return `
        <button class="class-card mission-card" data-mission="${lvl.index}" type="button">
          ${watermark}
          <div class="class-header">
            <span class="class-name">Mission ${lvl.index + 1}: ${lvl.name}</span>
            <span class="class-weapon" style="color:${biomeColor}">${lvl.biome.toUpperCase()}</span>
          </div>
          <div style="font-size:0.8rem;font-weight:900;color:#ffd447;margin:4px 0 6px;">
            ${lvl.objectiveHeadline}
          </div>
          <p class="class-desc" style="margin-bottom:8px;">${lvl.objectiveText}</p>
          <div class="badge-row">
            ${
              done
                ? '<span class="pill green" style="font-size:0.72rem;padding:2px 8px;">✓ COMPLETED (REPLAY)</span>'
                : '<span class="pill" style="font-size:0.72rem;padding:2px 8px;">READY TO DEPLOY</span>'
            }
          </div>
        </button>
      `;
    }).join('');

    this.container.innerHTML = `
      <div class="modal-card">
        <div class="top-bar">
          <div>
            <h2 class="game-title" style="font-size:1.75rem;">Select Mission</h2>
            <p class="subtitle">Operative: <strong>${cls.name}</strong> • All sectors open for deployment &amp; replay</p>
          </div>
          <div class="badge-row">
            <span class="pill gold">🎖 MEDALS: ${camp.medals}</span>
            <span class="pill">SCORE: ${camp.score.toLocaleString()}</span>
          </div>
        </div>

        <div class="section-label">Choose Sector to Deploy</div>
        <div class="mission-grid">${missionCardsHtml}</div>

        <div class="btn-row">
          <button class="btn secondary" id="ms-back" type="button">← CHANGE SOLDIER</button>
          ${
            camp.medals > 0
              ? `<button class="btn" id="ms-barracks" type="button">🎖 BARRACKS UPGRADES (${camp.medals})</button>`
              : ''
          }
          <button class="btn secondary small" id="ms-fs" type="button">
            ${this.engine.isFullscreenActive() ? 'Exit Fullscreen' : '⛶ Fullscreen'}
          </button>
        </div>
      </div>
    `;

    this.container.querySelectorAll<HTMLButtonElement>('[data-mission]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number.parseInt(btn.dataset.mission ?? '0', 10);
        this.engine.launchMission(idx);
      });
    });

    this.container.querySelector('#ms-back')?.addEventListener('click', () => {
      this.engine.returnToTitle();
    });
    this.container.querySelector('#ms-barracks')?.addEventListener('click', () => {
      this.engine.openBarracks();
    });
    this.container.querySelector('#ms-fs')?.addEventListener('click', () => {
      void this.engine.toggleFullscreen().then(() => this.renderMissionSelect());
    });
  }

  private renderBriefing(): void {
    const level = this.engine.getCurrentLevel();
    const cls = SOLDIER_CLASSES[this.engine.campaign.soldierClass];
    const biomeLabel = level.biome.toUpperCase();

    this.container.innerHTML = `
      <div class="modal-card compact">
        <div class="top-bar">
          <div>
            <div class="badge-row">
              <span class="pill green">MISSION ${level.index + 1} / ${LEVELS.length}</span>
              <span class="pill">${biomeLabel} SECTOR</span>
            </div>
            <h2 class="game-title" style="font-size:1.75rem;margin-top:8px;">${level.name}</h2>
            <p class="subtitle">${level.subtitle}</p>
          </div>
        </div>

        <div class="controls-tip" style="margin-top:10px;">
          <div style="font-size:0.75rem;text-transform:uppercase;letter-spacing:0.08em;color:#9ef5be;font-weight:800;">Mission Objective</div>
          <div style="font-size:1.15rem;font-weight:900;color:#ffd447;margin:3px 0 4px;">${level.objectiveHeadline}</div>
          <div>${level.objectiveText}</div>
        </div>

        <div class="stats-box">
          <div class="stat-tile">
            <div class="k">Operative</div>
            <div class="v">${cls.name}</div>
          </div>
          <div class="stat-tile">
            <div class="k">Score / Medals</div>
            <div class="v">${this.engine.campaign.score.toLocaleString()} • 🎖 ${this.engine.campaign.medals}</div>
          </div>
        </div>

        <div class="controls-tip">
          <strong>Radar Legend (Top-Right):</strong> Red dots = Enemies • Green ★ = Objective • Yellow box = Ammo • Red + = Medkit • Colored pips = Weapons &amp; Power-ups.
        </div>

        <div class="btn-row">
          <button class="btn primary" id="btn-launch" type="button">LAUNCH MISSION</button>
          <button class="btn secondary small" id="btn-fs" type="button">⛶ Fullscreen</button>
        </div>
      </div>
    `;

    this.container.querySelector('#btn-launch')?.addEventListener('click', () => {
      this.engine.beginMissionFromBriefing();
    });
    this.container.querySelector('#btn-fs')?.addEventListener('click', () => {
      void this.engine.toggleFullscreen();
    });
  }

  private renderPaused(): void {
    const s = this.engine.settings;
    this.container.innerHTML = `
      <div class="modal-card compact">
        <h2 class="game-title" style="font-size:1.7rem;">⚙ Settings</h2>
        <p class="subtitle">${this.engine.getCurrentLevel().name} • Score ${this.engine.campaign.score.toLocaleString()}</p>

        <div class="toggle-list">
          <div class="toggle-row">
            <span>Sound Effects</span>
            <button class="btn secondary small" id="p-mute" type="button">${s.muted ? 'Muted ✕' : 'On ♪'}</button>
          </div>
          <div class="toggle-row">
            <span>Move Controls Position</span>
            <button class="btn small" id="p-move-controls" type="button">✥ Move Controls</button>
          </div>
          <div class="toggle-row">
            <span>Swap Left / Right Preset</span>
            <button class="btn secondary small" id="p-swap" type="button">
              ${s.swapControls ? 'Joy Right' : 'Joy Left'}
            </button>
          </div>
          <div class="toggle-row">
            <span>Fullscreen Mode</span>
            <button class="btn secondary small" id="p-fs" type="button">
              ${this.engine.isFullscreenActive() ? 'Exit' : 'Enter'}
            </button>
          </div>
          <div class="toggle-row">
            <span>Show On-Screen Touch Controls</span>
            <button class="btn secondary small" id="p-touch" type="button">${s.showTouchControls ? 'Visible' : 'Hidden'}</button>
          </div>
        </div>

        <div class="btn-row">
          <button class="btn primary" id="p-resume" type="button">RESUME</button>
          <button class="btn secondary" id="p-retry" type="button">RESTART LEVEL</button>
        </div>
        <div class="btn-row" style="margin-top:8px;">
          <button class="btn secondary" id="p-missions" type="button">SELECT MISSION</button>
          <button class="btn danger" id="p-abandon" type="button">ABANDON GAME</button>
        </div>
      </div>
    `;

    this.container.querySelector('#p-resume')?.addEventListener('click', () => this.engine.resumeGame());
    this.container.querySelector('#p-retry')?.addEventListener('click', () => this.engine.retryCurrentLevel());
    this.container.querySelector('#p-missions')?.addEventListener('click', () => this.engine.openMissionSelect());
    this.container.querySelector('#p-abandon')?.addEventListener('click', () => this.engine.abandonGame());
    this.container.querySelector('#p-move-controls')?.addEventListener('click', () => {
      this.engine.enterCustomizeControls();
    });
    this.container.querySelector('#p-fs')?.addEventListener('click', () => {
      void this.engine.toggleFullscreen().then(() => this.renderPaused());
    });
    this.container.querySelector('#p-mute')?.addEventListener('click', () => {
      this.engine.updateSettings({ muted: !this.engine.settings.muted });
      this.renderPaused();
    });
    this.container.querySelector('#p-swap')?.addEventListener('click', () => {
      this.engine.resetControlPositions();
      this.engine.updateSettings({ swapControls: !this.engine.settings.swapControls });
      this.renderPaused();
    });
    this.container.querySelector('#p-touch')?.addEventListener('click', () => {
      this.engine.updateSettings({ showTouchControls: !this.engine.settings.showTouchControls });
      this.renderPaused();
    });
  }

  private renderCustomizeControls(): void {
    this.container.innerHTML = `
      <div class="customize-bar">
        <span class="customize-title">✥ DRAG CONTROLS TO MOVE (SAVED FOR SESSION)</span>
        <button class="btn secondary small" id="cc-reset" type="button">RESET DEFAULT</button>
        <button class="btn primary small" id="cc-done" type="button">SAVE &amp; DONE</button>
      </div>
    `;

    this.container.querySelector('#cc-reset')?.addEventListener('click', () => {
      this.engine.resetControlPositions();
      this.showToast('Controls reset to default layout');
    });
    this.container.querySelector('#cc-done')?.addEventListener('click', () => {
      this.engine.exitCustomizeControls();
    });
  }

  private renderDebrief(): void {
    const st = this.engine.lastMissionStats;
    if (!st) return;
    const isFinal = st.levelIndex >= LEVELS.length - 1;
    const medalsHtml = st.medalBreakdown.map((m) => `<li>🎖 ${m}</li>`).join('');

    this.container.innerHTML = `
      <div class="modal-card compact">
        <div class="badge-row">
          <span class="pill green">MISSION ACCOMPLISHED</span>
          <span class="pill gold">🎖 +${st.medalsEarned} MEDALS</span>
        </div>
        <h2 class="game-title" style="font-size:1.7rem;margin-top:8px;">${st.levelName} Cleared!</h2>

        <div class="stats-box">
          <div class="stat-tile">
            <div class="k">Mission Score</div>
            <div class="v" style="color:#ffe169">+${st.scoreEarned.toLocaleString()}</div>
          </div>
          <div class="stat-tile">
            <div class="k">Total / High Score</div>
            <div class="v">${this.engine.campaign.score.toLocaleString()} / ${this.engine.campaign.highScore.toLocaleString()}</div>
          </div>
          <div class="stat-tile">
            <div class="k">Enemies Eliminated</div>
            <div class="v">${st.enemiesKilled} / ${st.totalEnemies}</div>
          </div>
          <div class="stat-tile">
            <div class="k">Health / Time</div>
            <div class="v">${st.hpPercentRemaining}% • ${st.elapsedSeconds}s</div>
          </div>
        </div>

        <div class="section-label">Commendations Awarded</div>
        <ul class="medal-list">${medalsHtml}</ul>

        <div class="btn-row">
          ${
            !isFinal
              ? `<button class="btn" id="d-barracks" type="button">🎖 BARRACKS UPGRADES (${this.engine.campaign.medals})</button>`
              : ''
          }
          <button class="btn primary" id="d-next" type="button">
            ${isFinal ? 'VIEW FINAL CITATION →' : 'NEXT MISSION →'}
          </button>
        </div>
      </div>
    `;

    this.container.querySelector('#d-barracks')?.addEventListener('click', () => this.engine.openBarracks());
    this.container.querySelector('#d-next')?.addEventListener('click', () => this.engine.proceedToNextLevel());
  }

  private renderBarracks(): void {
    const camp = this.engine.campaign;
    const cls = SOLDIER_CLASSES[camp.soldierClass];
    const ids = Object.keys(UPGRADES) as UpgradeId[];

    const cardsHtml = ids
      .map((id) => {
        const cfg = UPGRADES[id];
        const rank = camp.upgrades[id];
        const maxed = rank >= cfg.maxRank;
        const canAfford = camp.medals >= cfg.cost && !maxed;
        const pips = Array.from({ length: cfg.maxRank }, (_, i) => `<span class="pip ${i < rank ? 'filled' : ''}"></span>`).join('');
        const extraNote =
          id === 'field_regen' && cls.baseRegenPerSec > 0
            ? ' (Boosts Medic passive heal speed!)'
            : '';

        return `
          <div class="upgrade-card">
            <div>
              <div class="upgrade-head">
                <span class="upgrade-title">${cfg.icon} ${cfg.name}</span>
                <div class="rank-pips">${pips}</div>
              </div>
              <p class="class-desc" style="margin:6px 0 0;">${cfg.description}${extraNote}</p>
            </div>
            <button
              class="btn ${canAfford ? '' : 'secondary'} small"
              data-upgrade="${id}"
              type="button"
              ${canAfford ? '' : 'disabled'}
            >
              ${maxed ? 'MAXED' : `UPGRADE • 🎖 ${cfg.cost}`}
            </button>
          </div>
        `;
      })
      .join('');

    this.container.innerHTML = `
      <div class="modal-card">
        <div class="top-bar">
          <div>
            <h2 class="game-title" style="font-size:1.7rem;">Barracks — Soldier Upgrades</h2>
            <p class="subtitle">Spend Commendations to upgrade your ${cls.name} before the next deployment.</p>
          </div>
          <span class="pill gold">🎖 MEDALS AVAILABLE: ${camp.medals}</span>
        </div>

        <div class="upgrade-grid">${cardsHtml}</div>

        <div class="btn-row">
          <button class="btn secondary" id="b-missions" type="button">SELECT MISSION</button>
          <button class="btn primary" id="b-deploy" type="button">DEPLOY NEXT MISSION →</button>
        </div>
      </div>
    `;

    this.container.querySelectorAll<HTMLButtonElement>('[data-upgrade]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.upgrade as UpgradeId;
        if (this.engine.buyUpgrade(id)) {
          this.renderBarracks();
        }
      });
    });

    this.container.querySelector('#b-missions')?.addEventListener('click', () => {
      this.engine.openMissionSelect();
    });
    this.container.querySelector('#b-deploy')?.addEventListener('click', () => {
      this.engine.proceedToNextLevel();
    });
  }

  private renderGameOver(): void {
    const camp = this.engine.campaign;
    const isNewHi = camp.score > 0 && camp.score >= camp.highScore;
    const reason = this.engine.failureReason ?? `Regroup and redeploy to ${this.engine.getCurrentLevel().name}.`;
    const flagCaptured = Boolean(this.engine.failureReason?.toLowerCase().includes('flag'));
    this.container.innerHTML = `
      <div class="modal-card compact">
        <span class="pill" style="color:#ff8a80;border-color:rgba(240,75,62,0.5);">
          ${flagCaptured ? 'FLAG CAPTURED' : 'OPERATIVE DOWN'}
        </span>
        <h2 class="game-title" style="font-size:1.85rem;color:#ff6b5e;margin-top:8px;">Mission Failed</h2>
        <p class="subtitle">${reason}</p>

        <div class="stats-box">
          <div class="stat-tile">
            <div class="k">Final Score</div>
            <div class="v" style="color:#ffe169">${camp.score.toLocaleString()}</div>
          </div>
          <div class="stat-tile">
            <div class="k">Session High Score</div>
            <div class="v">${camp.highScore.toLocaleString()} ${isNewHi ? '★' : ''}</div>
          </div>
        </div>

        <div class="btn-row">
          <button class="btn primary" id="g-retry" type="button">RETRY MISSION</button>
          <button class="btn secondary" id="g-missions" type="button">SELECT MISSION</button>
          <button class="btn secondary" id="g-title" type="button">CHANGE SOLDIER</button>
        </div>
      </div>
    `;

    this.container.querySelector('#g-retry')?.addEventListener('click', () => this.engine.retryCurrentLevel());
    this.container.querySelector('#g-missions')?.addEventListener('click', () => this.engine.openMissionSelect());
    this.container.querySelector('#g-title')?.addEventListener('click', () => this.engine.returnToTitle());
  }

  private renderCampaignVictory(): void {
    const camp = this.engine.campaign;
    const cls = SOLDIER_CLASSES[camp.soldierClass];
    this.container.innerHTML = `
      <div class="modal-card compact">
        <div class="badge-row">
          <span class="pill green">CAMPAIGN COMPLETE</span>
          <span class="pill gold">🎖 ${camp.totalMedalsEarned} TOTAL MEDALS</span>
        </div>
        <h2 class="game-title" style="font-size:1.85rem;margin-top:8px;">Victory, ${cls.name}!</h2>
        <p class="subtitle">All ${LEVELS.length} sectors secured — Jungle Outpost, Desert Stronghold, Besieged City, and Defend the Flag.</p>

        <div class="stats-box">
          <div class="stat-tile">
            <div class="k">Campaign Score</div>
            <div class="v" style="color:#ffe169">${camp.score.toLocaleString()}</div>
          </div>
          <div class="stat-tile">
            <div class="k">Session High Score</div>
            <div class="v">★ ${camp.highScore.toLocaleString()}</div>
          </div>
        </div>

        <div class="btn-row">
          <button class="btn primary" id="v-again" type="button">PLAY NEW CAMPAIGN</button>
        </div>
      </div>
    `;

    this.container.querySelector('#v-again')?.addEventListener('click', () => this.engine.returnToTitle());
  }
}
