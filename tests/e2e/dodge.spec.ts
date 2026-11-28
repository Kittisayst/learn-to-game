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
    const getHp = () => page.evaluate(() =>
        (window as unknown as { __game: { scene: { getScene: (k: string) => { healthText: { text: string } } } } }).__game.scene.getScene('UI').healthText.text);
    expect(await getHp()).toBe('100');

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
    expect(await getHp()).toBe('100');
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
    expect(Number(await getHp())).toBeLessThan(100);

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
