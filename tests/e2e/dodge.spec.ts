import { expect, test, type Page } from '@playwright/test';

/** Enter the Game scene on a clean farm save by pressing Enter on MainMenu, like a real player. */
async function startFreshFarm (page: Page)
{
    await page.addInitScript(() => { localStorage.removeItem('top-down-farm.save'); });
    await page.goto('/');
    await page.waitForFunction(() => Boolean((window as unknown as { __game?: unknown }).__game));
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game;
        return g.scene.isActive('MainMenu') || g.scene.isActive('Game');
    });

    const onMenu = await page.evaluate(() =>
        (window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('MainMenu'));
    if (onMenu) { await page.keyboard.press('Enter'); }

    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game;
        return g.scene.isActive('Game') && g.scene.isActive('UI');
    });
    await page.keyboard.press('F2'); // hide the debug panel
    await page.waitForTimeout(250);
}

test('Space rolls: moves the player, cannot be hurt in the safe stretch, can be afterwards', async ({ page }) =>
{
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
    page.on('console', msg => { if (msg.type() === 'error') { errors.push(`console.error: ${msg.text()}`); } });

    await startFreshFarm(page);
    const before = await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player: { x: number; y: number } } } } }).__game;
        const p = g.scene.getScene('Game').player;
        return { x: p.x, y: p.y };
    });
    // The HUD reads "HP 100/100"; the first number is what is left.
    const getHp = async () => Number((await page.evaluate(() =>
        (window as unknown as { __game: { scene: { getScene: (k: string) => { healthText: { text: string } } } } }).__game.scene.getScene('UI').healthText.text)).match(/\d+/)?.[0]);
    expect(await getHp()).toBe(100);

    // Hold right just long enough to point the roll that way, and roll.
    await page.keyboard.down('d');
    await page.keyboard.press('Space');
    await page.waitForTimeout(40);
    await page.keyboard.up('d');

    // Wait for the safe stretch, then take a blow: nothing lands, and the player is see-through.
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { dodging: { safe: boolean } } } } }).__game;
        return g.scene.getScene('Game').dodging.safe;
    }, null, { polling: 'raf' });
    const afterSafeHit = await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player: { alpha: number }; combat: { counterReady: boolean }; hurt: (d: number) => void } } } }).__game;
        const s = g.scene.getScene('Game');
        const alpha = s.player.alpha;
        s.hurt(10);
        return { alpha, counterReady: s.combat.counterReady };
    });
    expect(await getHp()).toBe(100);
    expect(afterSafeHit.alpha).toBeLessThan(1);
    expect(afterSafeHit.counterReady).toBe(true);
    await page.screenshot({ path: 'test-results/06-dodge-safe.png' });

    // The roll carried the player to the right, about three tiles, and it said so.
    await page.waitForTimeout(700);
    const after = await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player: { x: number; y: number; alpha: number }; dodging: { noted: number; state: { startedAt: number } } } } } }).__game;
        const s = g.scene.getScene('Game');
        return { x: s.player.x, y: s.player.y, alpha: s.player.alpha, noted: s.dodging.noted, startedAt: s.dodging.state.startedAt };
    });
    expect(after.x - before.x).toBeGreaterThan(18);
    expect(after.x - before.x).toBeLessThan(60);
    expect(Math.abs(after.y - before.y)).toBeLessThan(4);
    expect(after.alpha).toBe(1);
    expect(after.noted).toBe(after.startedAt);

    // Outside the roll a blow lands as usual.
    await page.waitForTimeout(900);
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { hurt: (d: number) => void } } } }).__game;
        g.scene.getScene('Game').hurt(10);
    });
    expect(await getHp()).toBeLessThan(100);

    expect(errors).toEqual([]);
});

test('standing still, Space rolls the way the player faces, and holding it does not roll twice', async ({ page }) =>
{
    await startFreshFarm(page);
    const before = await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player: { x: number; y: number } } } } }).__game;
        const p = g.scene.getScene('Game').player;
        return { x: p.x, y: p.y };
    });

    await page.keyboard.down('Space');
    await page.waitForTimeout(900); // far longer than one roll and its wait: key repeat must not start another
    await page.keyboard.up('Space');
    await page.waitForTimeout(200);

    const after = await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player: { x: number; y: number } } } } }).__game;
        const p = g.scene.getScene('Game').player;
        return { x: p.x, y: p.y };
    });
    // Facing down at the start: one roll of about 48px, straight down.
    expect(after.y - before.y).toBeGreaterThan(18);
    expect(after.y - before.y).toBeLessThan(60);
    expect(Math.abs(after.x - before.x)).toBeLessThan(4);
});

test('Q locks onto a nearby enemy and keeps the player facing it while strafing', async ({ page }) =>
{
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
    page.on('console', msg => { if (msg.type() === 'error') { errors.push(`console.error: ${msg.text()}`); } });

    await startFreshFarm(page);

    // Move to the mine where slimes are active, and position the player within lock-on range of the first beast.
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { restart: (d: object) => void } } } } }).__game;
        g.scene.getScene('Game').scene.restart({ map: 'mine', spawn: 'default' });
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { mapName?: string; beasts?: { living: () => unknown[] } } } } }).__game;
        const s = g.scene.getScene('Game');
        return s?.mapName === 'mine' && (s.beasts?.living().length ?? 0) > 0;
    });

    // Place the first slime 48px to the right of the player so lock-on acquires it cleanly.
    await page.evaluate(() =>
    {
        const g = (window as unknown as {
            __game: { scene: { getScene: (k: string) => { player: { x: number; y: number }; beasts: { living: () => { mind: { x: number; y: number; home: { x: number; y: number } } }[] } } } };
        }).__game;
        const s = g.scene.getScene('Game');
        const b = s.beasts.living()[0].mind;
        b.x = s.player.x + 48;
        b.y = s.player.y;
        b.home = { x: b.x, y: b.y };
    });

    await page.keyboard.press('q');
    await page.waitForTimeout(100);

    // Strafe left (away from the enemy to the right): player should move left while still facing right!
    const beforeX = await page.evaluate(() =>
        (window as unknown as { __game: { scene: { getScene: (k: string) => { player: { x: number } } } } }).__game.scene.getScene('Game').player.x);
    await page.keyboard.down('a');
    await page.waitForTimeout(220);
    const state = await page.evaluate(() =>
    {
        const g = (window as unknown as {
            __game: { scene: { getScene: (k: string) => { player: { x: number; facing: string; lockedTarget: unknown }; combat: { lockedPrey: unknown } } } };
        }).__game;
        const s = g.scene.getScene('Game');
        return { x: s.player.x, facing: s.player.facing, locked: !!s.combat.lockedPrey && !!s.player.lockedTarget };
    });
    await page.keyboard.up('a');
    await page.screenshot({ path: 'test-results/10-lock-on.png' });

    expect(state.locked).toBe(true);
    expect(state.x).toBeLessThan(beforeX - 5);
    expect(state.facing).toBe('right');

    // Pressing Q again unlocks.
    await page.keyboard.press('q');
    await page.waitForTimeout(80);
    const unlocked = await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { combat: { lockedPrey: unknown } } } } }).__game;
        return !g.scene.getScene('Game').combat.lockedPrey;
    });
    expect(unlocked).toBe(true);
    expect(errors).toEqual([]);
});

test('farm training yard has straw dummies you can lock onto and strike', async ({ page }) =>
{
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
    page.on('console', msg => { if (msg.type() === 'error') { errors.push(`console.error: ${msg.text()}`); } });

    await startFreshFarm(page);

    // Move next to the farm's right-hand straw dummy at (14, 13), equip Axe (3), lock on (Q), and strike (E).
    await page.evaluate(() =>
    {
        const g = (window as unknown as {
            __game: { scene: { getScene: (k: string) => { level: { tileCenter: (x: number, y: number) => { x: number; y: number } }; player: { setPosition: (x: number, y: number) => void } } } };
        }).__game;
        const s = g.scene.getScene('Game');
        const spot = s.level.tileCenter(15, 13);
        s.player.setPosition(spot.x, spot.y);
    });
    await page.keyboard.press('3'); // Axe
    await page.keyboard.press('q'); // Lock onto dummy
    await page.waitForTimeout(120);
    await page.keyboard.press('e'); // Strike dummy
    await page.waitForTimeout(350);
    await page.screenshot({ path: 'test-results/11-farm-dummy.png' });

    const dummyState = await page.evaluate(() =>
    {
        const g = (window as unknown as {
            __game: { scene: { getScene: (k: string) => { beasts: { living: () => { id: string; mind: { health: number } }[] }; combat: { lockedPrey: { id: string } | null } } } };
        }).__game;
        const s = g.scene.getScene('Game');
        const lockedId = s.combat.lockedPrey?.id ?? '';
        const target = s.beasts.living().find(b => b.id === lockedId);
        return { count: s.beasts.living().length, lockedId, hp: target?.mind.health ?? -1 };
    });

    expect(dummyState.count).toBe(2);
    expect(dummyState.lockedId).toContain('farm:dummy:');
    expect(dummyState.hp).toBeLessThan(100);
    expect(errors).toEqual([]);
});

test('bow shoots arrows from range at a locked straw dummy and consumes 1 arrow', async ({ page }) =>
{
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
    page.on('console', msg => { if (msg.type() === 'error') { errors.push(`console.error: ${msg.text()}`); } });

    await startFreshFarm(page);

    // Stand 4 tiles east of the dummy at (14, 13), give bow + 5 arrows, select bow, lock on (Q), and shoot (E).
    await page.evaluate(async () =>
    {
        const { hotbar } = await import('/src/game/state/hotbar.ts');
        // The bow is locked until Hunter's Aim: the two starting skill points pay for it and its parent.
        const { skills } = await import('/src/game/state/skills.ts');
        skills.unlock('sword_mastery');
        skills.unlock('marksman_basics');
        hotbar.add('bow', 1);
        hotbar.add('arrow', 5);
        const bowSlot = hotbar.slots.findIndex(s => s?.id === 'bow');
        hotbar.select(bowSlot);
        const g = (window as unknown as {
            __game: { scene: { getScene: (k: string) => { level: { tileCenter: (x: number, y: number) => { x: number; y: number } }; player: { setPosition: (x: number, y: number) => void } } } };
        }).__game;
        const s = g.scene.getScene('Game');
        const spot = s.level.tileCenter(18, 13);
        s.player.setPosition(spot.x, spot.y);
    });

    await page.keyboard.press('q'); // Lock onto right straw dummy
    await page.waitForTimeout(100);
    await page.keyboard.press('e'); // Shoot arrow from 4 tiles away
    await page.waitForTimeout(75);
    await page.screenshot({ path: 'test-results/12-bow-draw.png' });
    await page.waitForTimeout(500); // Allow arrow to release, fly, and impact

    const result = await page.evaluate(async () =>
    {
        const { hotbar } = await import('/src/game/state/hotbar.ts');
        const g = (window as unknown as {
            __game: { scene: { getScene: (k: string) => { beasts: { living: () => { id: string; mind: { health: number } }[] }; combat: { lockedPrey: { id: string } | null } } } };
        }).__game;
        const s = g.scene.getScene('Game');
        const lockedId = s.combat.lockedPrey?.id ?? '';
        const target = s.beasts.living().find(b => b.id === lockedId);
        return { arrowsLeft: hotbar.count('arrow'), hp: target?.mind.health ?? -1 };
    });

    expect(result.arrowsLeft).toBe(4);
    expect(result.hp).toBeLessThan(100);
    expect(errors).toEqual([]);
});
