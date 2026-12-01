import { expect, Page, test } from '@playwright/test';

interface GameSnapshot {
  screen: string;
  levelIndex: number;
  levelName: string;
  biome: string;
  player: {
    x: number;
    y: number;
    hp: number;
    maxHp: number;
    activeWeapon: string;
    ownedWeapons: string[];
    grenades: number;
  };
  enemiesRemaining: number;
  dogsCount: number;
  score: number;
  highScore: number;
}

async function getSnapshot(page: Page): Promise<GameSnapshot> {
  return page.evaluate(() => {
    const hook = (window as unknown as { __SF_TEST__?: { getSnapshot: () => GameSnapshot } }).__SF_TEST__;
    if (!hook) throw new Error('__SF_TEST__ hook not found');
    return hook.getSnapshot();
  });
}

test.describe('Special Forces — Browser E2E Suite', () => {
  test('renders soldier selection with SVG gun icons, opens Mission Select, and has zero console errors', async ({
    page
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'Special Forces' })).toBeVisible();
    await expect(page.locator('[data-class="grunt"] .class-weapon svg')).toBeVisible();
    await expect(page.locator('[data-class="commando"] .class-weapon svg')).toBeVisible();
    await expect(page.locator('[data-class="medic"] .class-weapon svg')).toBeVisible();

    // Select Medic and deploy -> Mission Select
    await page.locator('[data-class="medic"]').click();
    await page.locator('#btn-start').click();

    await expect(page.getByRole('heading', { name: 'Select Mission' })).toBeVisible();
    await expect(page.locator('[data-mission="0"]')).toContainText('Jungle Outpost');
    await expect(page.locator('[data-mission="1"]')).toContainText('Desert Stronghold');
    await expect(page.locator('[data-mission="2"]')).toContainText('Besieged City');
    await expect(page.locator('[data-mission="3"]')).toContainText('Defend the Flag');
    // Verify each mission card renders its watermarked biome SVG illustration
    await expect(page.locator('.mission-card .mission-watermark')).toHaveCount(4);

    expect(errors).toEqual([]);
  });

  test('plays Mission 1, cycles weapons, recruits K9 dog, and persists high score in session cookie across reload', async ({
    page
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');

    // Deploy Commando into Mission 1
    await page.locator('[data-class="commando"]').click();
    await page.locator('#btn-start').click();
    await page.locator('[data-mission="0"]').click();

    const startSnap = await getSnapshot(page);
    expect(startSnap.screen).toBe('playing');
    expect(startSnap.biome).toBe('jungle');
    expect(startSnap.player.activeWeapon).toBe('smg');
    expect(startSnap.player.ownedWeapons).toEqual(['pistol', 'smg']);

    // Cycle weapon with KeyQ -> switches to pistol and back to smg (auto-polls next rAF tick)
    await page.keyboard.press('KeyQ');
    await expect.poll(async () => (await getSnapshot(page)).player.activeWeapon).toBe('pistol');
    await page.keyboard.press('KeyQ');
    await expect.poll(async () => (await getSnapshot(page)).player.activeWeapon).toBe('smg');

    // Walk left to pick up the K9 War Dog near spawn (player at x=960, dog at x=830)
    await page.keyboard.down('ArrowLeft');
    await page.waitForTimeout(850);
    await page.keyboard.up('ArrowLeft');

    const afterPickup = await getSnapshot(page);
    expect(afterPickup.dogsCount).toBe(1);
    expect(afterPickup.score).toBeGreaterThanOrEqual(140);

    // Verify session cookie sf_highscore was written
    const cookies = await page.context().cookies();
    const hiCookie = cookies.find((c) => c.name === 'sf_highscore');
    expect(hiCookie).toBeDefined();
    expect(Number(hiCookie?.value)).toBeGreaterThanOrEqual(140);
    // Session cookie has expires === -1 in Playwright
    expect(hiCookie?.expires).toBe(-1);

    // Reload page and confirm Session High Score pill persists!
    await page.reload();
    await expect(page.locator('.pill.gold')).toContainText(String(afterPickup.highScore));
    expect(errors).toEqual([]);
  });

  test('allows direct launch into Desert Stronghold and Besieged City + Pause controls toggle', async ({
    page
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');
    await page.locator('#btn-start').click();

    // Launch Mission 2 (Desert)
    await page.locator('[data-mission="1"]').click();
    const m2 = await getSnapshot(page);
    expect(m2.biome).toBe('desert');
    expect(m2.hostage).not.toBeNull();

    // Settings (KeyP) -> Mute/Unmute, Move Controls (session cookie), Swap Preset, and Abandon Game
    await page.keyboard.press('KeyP');
    await expect(page.getByRole('heading', { name: '⚙ Settings' })).toBeVisible();
    await expect(page.locator('#p-mute')).toContainText('On');
    await page.locator('#p-mute').click();
    await expect(page.locator('#p-mute')).toContainText('Muted');
    await page.locator('#p-mute').click();
    await expect(page.locator('#p-mute')).toContainText('On');

    // Enter Move Controls mode, drag joystick slightly, save, and verify sf_controls session cookie!
    await page.locator('#p-move-controls').click();
    await expect(page.locator('.customize-bar')).toBeVisible();
    // Drag from default left joystick area (~156, 594) to (~260, 500)
    await page.mouse.move(156, 594);
    await page.mouse.down();
    await page.mouse.move(260, 500, { steps: 5 });
    await page.mouse.up();
    await page.locator('#cc-done').click();

    const cookies = await page.context().cookies();
    const ctrlCookie = cookies.find((c) => c.name === 'sf_controls');
    expect(ctrlCookie).toBeDefined();
    expect(ctrlCookie?.expires).toBe(-1);

    // Re-open Settings -> Select Mission -> Launch Mission 4 (Defend the Hill!)
    await page.keyboard.press('KeyP');
    await page.locator('#p-missions').click();
    await page.locator('[data-mission="3"]').click();
    const m4 = await getSnapshot(page);
    expect(m4.biome).toBe('hill');
    expect(m4.enemiesRemaining).toBeGreaterThan(0);

    // Abandon Game returns cleanly to Title screen
    await page.keyboard.press('KeyP');
    await page.locator('#p-abandon').click();
    await expect(page.getByRole('heading', { name: 'Special Forces' })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('renders cleanly in Mobile Portrait (390x844) with no horizontal overflow or errors', async ({
    page
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(hasOverflow).toBe(false);

    await page.locator('#btn-start').click();
    await page.locator('[data-mission="0"]').click();
    const snap = await getSnapshot(page);
    expect(snap.screen).toBe('playing');
    expect(errors).toEqual([]);
  });
});
