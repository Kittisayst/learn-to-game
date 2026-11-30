import { expect, test, type Page } from '@playwright/test';

const GAME_W = 960;
const GAME_H = 540;

/** Click a point given in logical game coordinates (960x540) on the Phaser canvas. */
async function clickGame (page: Page, gx: number, gy: number, button: 'left' | 'right' = 'left')
{
    const box = await page.locator('canvas').first().boundingBox();
    expect(box).not.toBeNull();
    const x = box!.x + (gx / GAME_W) * box!.width;
    const y = box!.y + (gy / GAME_H) * box!.height;
    await page.mouse.move(x, y);
    await page.mouse.click(x, y, { button });
}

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
    if (onMenu)
    {
        await page.keyboard.press('Enter');
    }

    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game;
        return g.scene.isActive('Game') && g.scene.isActive('UI');
    });

    // Hide the debug panel if open so screenshots show the full game canvas.
    await page.keyboard.press('F2');
    await page.waitForTimeout(250);
}

test('backpack trash slot, drop outside, and workbench with linked chest', async ({ page }) =>
{
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
    page.on('console', msg =>
    {
        if (msg.type() === 'error') { errors.push(`console.error: ${msg.text()}`); }
    });

    await startFreshFarm(page);

    // --- 1. Backpack (I): TRASH slot + drop outside ---
    await page.keyboard.press('i');
    await page.waitForFunction(() =>
        (window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('Inventory'));
    await page.waitForTimeout(150);

    // Panel layout for Stardew backpack mode: width=636, height=384 -> left=162, top=64
    const left = (GAME_W - 636) / 2;
    const top = Math.max(42, (GAME_H - 384) / 2 - 14);
    const slotX = (col: number) => left + 20 + col * 50 + 23;
    const slotY = top + 56 + 23;
    const trashX = left + 636 + 12 + 27;
    const trashY = top + 56 + 146 - 27;

    // Pick up slot 5 (Turnip Seeds) and hover over TRASH for screenshot
    await clickGame(page, slotX(5), slotY);
    const box = await page.locator('canvas').first().boundingBox();
    await page.mouse.move(box!.x + (trashX / GAME_W) * box!.width, box!.y + (trashY / GAME_H) * box!.height);
    await page.waitForTimeout(100);
    await page.screenshot({ path: 'test-results/01-backpack-trash.png' });

    // Click TRASH to delete Turnip Seeds
    await clickGame(page, trashX, trashY);
    await page.waitForTimeout(100);
    const afterTrashHint = await page.evaluate(() =>
        (window as unknown as { __game: { scene: { getScene: (k: string) => { hint?: { text: string } } } } }).__game.scene.getScene('Inventory').hint?.text ?? '');
    expect(afterTrashHint).toBe('Deleted Turnip Seeds x10');

    // Try trashing slot 0 (Hoe) -> should be blocked
    await clickGame(page, slotX(0), slotY);
    await clickGame(page, trashX, trashY);
    await page.waitForTimeout(100);
    const afterHoeHint = await page.evaluate(() =>
        (window as unknown as { __game: { scene: { getScene: (k: string) => { hint?: { text: string } } } } }).__game.scene.getScene('Inventory').hint?.text ?? '');
    expect(afterHoeHint).toBe("Can't delete Hoe");

    // Release Hoe back to slot 0, then pick up slot 6 (Tomato Seeds) and click outside panel to drop it
    await clickGame(page, slotX(0), slotY);
    await clickGame(page, slotX(6), slotY);
    await clickGame(page, 40, 40);
    await page.waitForTimeout(100);
    const afterDropHint = await page.evaluate(() =>
        (window as unknown as { __game: { scene: { getScene: (k: string) => { hint?: { text: string } } } } }).__game.scene.getScene('Inventory').hint?.text ?? '');
    expect(afterDropHint).toBe('Dropped Tomato Seeds x5');

    // Close Backpack via the panel's × button
    await clickGame(page, left + 636 - 28, top + 26);
    await page.waitForFunction(() =>
        !(window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('Inventory'));
    await page.waitForTimeout(450);

    // Verify HUD hotbar updated AND dropped Tomato Seeds is sitting on the ground
    const afterClose = await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => Record<string, unknown> } } }).__game;
        const ui = g.scene.getScene('UI') as { icons?: { visible: boolean }[]; counts?: { text: string }[] };
        const game = g.scene.getScene('Game') as { drops?: { items: unknown[] } };
        return {
            icon5Visible: ui.icons?.[5]?.visible,
            icon6Visible: ui.icons?.[6]?.visible,
            dropsCount: game.drops?.items?.length,
        };
    });
    expect(afterClose).toEqual({ icon5Visible: false, icon6Visible: false, dropsCount: 1 });
    await page.screenshot({ path: 'test-results/02-dropped-item.png' });

    // --- 2. Workbench: place next to a chest, inspect sprite + shadow, open WORKBENCH UI ---
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => Record<string, unknown> } } }).__game;
        const game = g.scene.getScene('Game') as {
            level: { worldToTile: (x: number, y: number) => { x: number; y: number }; setBuilt: (x: number, y: number, tile: string) => void };
            player: { x: number; y: number };
        };
        const p = game.level.worldToTile(game.player.x, game.player.y);
        (window as unknown as { __wbTile?: { x: number; y: number } }).__wbTile = { x: p.x + 1, y: p.y };
        game.level.setBuilt(p.x + 1, p.y, 'workbench');
        game.level.setBuilt(p.x + 2, p.y, 'chest');
    });
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'test-results/03-workbench-farm.png' });

    // Open the workbench screen via Game's ScenePlugin
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { launch: (k: string, d?: object) => void; pause: () => void } } } } }).__game;
        const game = g.scene.getScene('Game');
        const wb = (window as unknown as { __wbTile: { x: number; y: number } }).__wbTile;
        game.scene.launch('Crafting', { workbench: { map: 'farm', x: wb.x, y: wb.y } });
        game.scene.pause();
    });
    await page.waitForFunction(() =>
        (window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('Crafting'));
    await page.waitForTimeout(150);
    await page.screenshot({ path: 'test-results/04-workbench-ui.png' });

    // --- 3. Visual check of small & large rocks/bushes on the south farm ---
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => Record<string, unknown> } } }).__game;
        const craft = g.scene.getScene('Crafting') as { scene: { stop: () => void; resume: (k: string) => void } };
        craft.scene.resume('Game');
        craft.scene.stop();
        const game = g.scene.getScene('Game') as {
            level: { tileCenter: (x: number, y: number) => { x: number; y: number } };
            player: { setPosition: (x: number, y: number) => void };
        };
        const spot = game.level.tileCenter(23, 20);
        game.player.setPosition(spot.x, spot.y);
    });
    await page.waitForTimeout(350);
    await page.screenshot({ path: 'test-results/05-rocks-bushes.png' });

    expect(errors).toEqual([]);
});

test('player walks diagonally using 8-direction sprites and animations', async ({ page }) =>
{
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
    page.on('console', msg => { if (msg.type() === 'error') { errors.push(`console.error: ${msg.text()}`); } });

    await startFreshFarm(page);

    // Walk down-right (S + D)
    await page.keyboard.down('s');
    await page.keyboard.down('d');
    await page.waitForTimeout(250);
    const downRight = await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player: { look: string; anims: { currentAnim?: { key: string } } } } } } }).__game;
        const p = g.scene.getScene('Game').player;
        return { look: p.look, anim: p.anims.currentAnim?.key ?? '' };
    });
    await Promise.all([page.keyboard.up('s'), page.keyboard.up('d')]);
    await page.waitForTimeout(100);
    const downRightStand = await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player: { look: string; frame: { name: string | number } } } } } }).__game;
        const p = g.scene.getScene('Game').player;
        return { look: p.look, frame: String(p.frame.name) };
    });

    expect(downRight).toEqual({ look: 'down_right', anim: 'player-walk-down_right' });
    // standing, the farmer breathes through the idle frames of the way they face
    expect(downRightStand).toEqual({ look: 'down_right', frame: expect.stringMatching(/^idle_down_right_[0-3]$/) });

    // Walk up-left (W + A)
    await page.keyboard.down('w');
    await page.keyboard.down('a');
    await page.waitForTimeout(250);
    const upLeft = await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player: { look: string; anims: { currentAnim?: { key: string } } } } } } }).__game;
        const p = g.scene.getScene('Game').player;
        return { look: p.look, anim: p.anims.currentAnim?.key ?? '' };
    });
    await Promise.all([page.keyboard.up('w'), page.keyboard.up('a')]);

    expect(upLeft).toEqual({ look: 'up_left', anim: 'player-walk-up_left' });
    expect(errors).toEqual([]);
});

test('mine map loads with ore nodes and furnace smelting UI', async ({ page }) =>
{
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
    page.on('console', msg => { if (msg.type() === 'error') { errors.push(`console.error: ${msg.text()}`); } });

    await startFreshFarm(page);

    // Load the mine map directly (same path as walking into the forest cave entrance)
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { restart: (d: object) => void } } } } }).__game;
        g.scene.getScene('Game').scene.restart({ map: 'mine', spawn: 'default' });
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { mapName?: string } } } }).__game;
        return g.scene.getScene('Game')?.mapName === 'mine';
    });
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'test-results/07-mine-cavern.png' });

    // Open the furnace smelting UI
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { launch: (k: string, d?: object) => void; pause: () => void } } } } }).__game;
        const game = g.scene.getScene('Game');
        game.scene.launch('Crafting', { furnace: true });
        game.scene.pause();
    });
    await page.waitForFunction(() =>
        (window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('Crafting'));
    await page.waitForTimeout(150);
    await page.screenshot({ path: 'test-results/08-furnace-ui.png' });

    // Close furnace and visit deeper mine floor (mine_deep)
    await page.keyboard.press('Escape');
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { restart: (d: object) => void } } } } }).__game;
        g.scene.getScene('Game').scene.restart({ map: 'mine_deep', spawn: 'default' });
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { mapName?: string } } } }).__game;
        return g.scene.getScene('Game')?.mapName === 'mine_deep';
    });
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'test-results/09-mine-deep.png' });

    // Move near the Giant Slime King boss in mine_deep to rouse it and verify the top Boss HP bar appears.
    const bossVisible = await page.evaluate(() =>
    {
        const g = (window as unknown as {
            __game: {
                scene: {
                    getScene: (k: string) => {
                        player?: { setPosition: (x: number, y: number) => void };
                        beasts?: { living: () => { def: { id: string }; mind: { x: number; y: number } }[] };
                    };
                };
            };
        }).__game;
        const s = g.scene.getScene('Game');
        const king = s.beasts?.living().find(b => b.def.id === 'slime_king');
        if (!king || !s.player) { return false; }
        s.player.setPosition(king.mind.x - 42, king.mind.y);
        return true;
    });
    expect(bossVisible).toBe(true);
    await page.waitForTimeout(250);
    await page.screenshot({ path: 'test-results/13-slime-king.png' });
    const bossLabel = await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { bossLabel?: { visible: boolean; text: string } } } } }).__game;
        const lbl = g.scene.getScene('UI').bossLabel;
        return { visible: lbl?.visible ?? false, text: lbl?.text ?? '' };
    });
    expect(bossLabel.visible).toBe(true);
    expect(bossLabel.text).toContain('SLIME KING');

    expect(errors).toEqual([]);
});

test('village notice board opens daily quests and pays gold on delivery', async ({ page }) =>
{
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
    page.on('console', msg => { if (msg.type() === 'error') { errors.push(`console.error: ${msg.text()}`); } });

    await startFreshFarm(page);

    // Give items for Day 1's first quest, go to village, and open the Notice Board UI.
    const expectedGold = await page.evaluate(async () =>
    {
        const { quests } = await import('/src/game/state/quests.ts');
        const { hotbar } = await import('/src/game/state/hotbar.ts');
        const { wallet } = await import('/src/game/state/wallet.ts');
        const [first] = quests.today(1);
        hotbar.add(first.item, first.count);
        const target = wallet.money + first.gold;
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { restart: (d: object) => void } } } } }).__game;
        g.scene.getScene('Game').scene.restart({ map: 'village', spawn: 'default' });
        return target;
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { mapName?: string } } } }).__game;
        return g.scene.getScene('Game')?.mapName === 'village';
    });
    await page.waitForTimeout(200);

    // Position player near the village square notice board (17, 8) and capture in-world view
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player?: { setPosition: (x: number, y: number) => void } } } } }).__game;
        g.scene.getScene('Game').player?.setPosition(17.5 * 16, 10 * 16);
    });
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'test-results/15-village-board.png' });

    // Open Notice Board overlay
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { launch: (k: string) => void; pause: () => void } } } } }).__game;
        const s = g.scene.getScene('Game');
        s.scene.launch('Quests');
        s.scene.pause();
    });
    await page.waitForFunction(() =>
        (window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('Quests'));
    await page.waitForTimeout(150);
    await page.screenshot({ path: 'test-results/14-notice-board.png' });

    // Deliver quest #1 via key '1'
    await page.keyboard.press('1');
    await page.waitForTimeout(150);

    const moneyAfter = await page.evaluate(async () =>
    {
        const { wallet } = await import('/src/game/state/wallet.ts');
        return wallet.money;
    });
    expect(moneyAfter).toBe(expectedGold);
    expect(errors).toEqual([]);
});

test('foraging spawns wild items, alchemy cauldron brews potions, and drinking applies buff', async ({ page }) =>
{
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
    page.on('console', msg => { if (msg.type() === 'error') { errors.push(`console.error: ${msg.text()}`); } });

    await startFreshFarm(page);

    // Place an Alchemy Cauldron next to the player, unlock Alchemy/Elixir skills, and stock ingredients for Swiftness Elixir
    await page.evaluate(async () =>
    {
        const { growth } = await import('/src/game/state/growth.ts');
        const { skills } = await import('/src/game/state/skills.ts');
        const { placed } = await import('/src/game/state/placed.ts');
        const { hotbar } = await import('/src/game/state/hotbar.ts');
        growth.gain(6000);
        for (const id of ['wilds_ranch', 'farm_kitchen', 'artisan_craft', 'alchemy_basics', 'elixir_gourmet'] as const)
        {
            skills.unlock(id);
        }
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player: { x: number; y: number } } } } }).__game;
        const p = g.scene.getScene('Game').player;
        const tx = Math.floor(p.x / 16) + 2;
        const ty = Math.floor(p.y / 16);
        placed.add('farm', tx, ty, 'cauldron');
        hotbar.add('bird_egg', 1);
        hotbar.add('bat_wing', 1);
        hotbar.add('wild_herb', 1);
    });
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'test-results/16-cauldron-world.png' });

    // Open the Alchemy Cauldron UI and brew Swiftness Elixir (row #4)
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { launch: (k: string, d?: object) => void; pause: () => void } } } } }).__game;
        const s = g.scene.getScene('Game');
        s.scene.launch('Crafting', { cauldron: true });
        s.scene.pause();
    });
    await page.waitForFunction(() =>
        (window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('Crafting'));
    await page.waitForTimeout(150);
    await page.screenshot({ path: 'test-results/17-alchemy-ui.png' });

    await page.keyboard.press('4');
    await page.waitForTimeout(150);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);

    // Select Swiftness Elixir and drink it with F
    const drankSlot = await page.evaluate(async () =>
    {
        const { hotbar } = await import('/src/game/state/hotbar.ts');
        const idx = hotbar.slots.findIndex(s => s?.id === 'swiftness_elixir');
        if (idx >= 0) { hotbar.select(idx); }
        return idx;
    });
    expect(drankSlot).toBeGreaterThanOrEqual(0);
    await page.keyboard.press('f');
    await page.waitForTimeout(200);

    const swiftActive = await page.evaluate(async () =>
    {
        const { buffs } = await import('/src/game/state/buffs.ts');
        return buffs.remaining('swift') > 0 && buffs.speedFactor > 1.2;
    });
    expect(swiftActive).toBe(true);
    expect(errors).toEqual([]);
});

test('M opens the World Map with live radar and seasonal calendar', async ({ page }) =>
{
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
    page.on('console', msg => { if (msg.type() === 'error') { errors.push(`console.error: ${msg.text()}`); } });

    await startFreshFarm(page);

    // Switch to Autumn (Day 30) to verify seasonal tint & HUD calendar, then open World Map with M
    await page.evaluate(async () =>
    {
        const { clock } = await import('/src/game/state/clock.ts');
        clock.restore(30, 10 * 60);
    });
    await page.waitForTimeout(250);
    await page.screenshot({ path: 'test-results/18-autumn-farm.png' });

    await page.keyboard.press('m');
    await page.waitForFunction(() =>
        (window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('Map'));
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'test-results/19-world-map.png' });

    await page.keyboard.press('m');
    await page.waitForFunction(() =>
        !(window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('Map'));

    // Open Controls & Keys menu with H to verify the tabbed menu and clean help screen
    await page.keyboard.press('h');
    await page.waitForFunction(() =>
        (window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('Controls'));
    await page.waitForTimeout(150);
    await page.screenshot({ path: 'test-results/20-controls-tabs.png' });
    await page.keyboard.press('h');

    expect(errors).toEqual([]);
});

test('town library, apothecary, and N villagers directory show all 7 specialized NPCs', async ({ page }) =>
{
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
    page.on('console', msg => { if (msg.type() === 'error') { errors.push(`console.error: ${msg.text()}`); } });

    await startFreshFarm(page);

    // Open Town & Villagers directory (N)
    await page.keyboard.press('n');
    await page.waitForFunction(() =>
        (window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('Town'));
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'test-results/21-town-villagers.png' });
    await page.keyboard.press('n');

    // Visit Town Library (library) and open the Almanac Book Reader
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { restart: (d: object) => void } } } } }).__game;
        g.scene.getScene('Game').scene.restart({ map: 'library', spawn: 'default' });
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { mapName?: string } } } }).__game;
        return g.scene.getScene('Game')?.mapName === 'library';
    });
    await page.waitForTimeout(250);
    await page.screenshot({ path: 'test-results/22-town-library.png' });

    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { launch: (k: string) => void; pause: () => void } } } } }).__game;
        const s = g.scene.getScene('Game');
        s.scene.launch('LibraryBook');
        s.scene.pause();
    });
    await page.waitForFunction(() =>
        (window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('LibraryBook'));
    await page.waitForTimeout(150);
    await page.screenshot({ path: 'test-results/23-library-almanac.png' });
    await page.keyboard.press('Escape');

    // Visit Somsi's Herbalist Apothecary (apothecary)
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { restart: (d: object) => void } } } } }).__game;
        g.scene.getScene('Game').scene.restart({ map: 'apothecary', spawn: 'default' });
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { mapName?: string } } } }).__game;
        return g.scene.getScene('Game')?.mapName === 'apothecary';
    });
    await page.waitForTimeout(250);
    await page.screenshot({ path: 'test-results/24-apothecary.png' });

    // Visit Forest at 10:30 to verify Boun (Lumberjack) & Somsi (Herbalist) actively working in the woods
    await page.evaluate(async () =>
    {
        const { clock } = await import('/src/game/state/clock.ts');
        clock.restore(1, 10 * 60 + 30);
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { restart: (d: object) => void } } } } }).__game;
        g.scene.getScene('Game').scene.restart({ map: 'forest', spawn: 'default' });
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { mapName?: string } } } }).__game;
        return g.scene.getScene('Game')?.mapName === 'forest';
    });
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player?: { setPosition: (x: number, y: number) => void } } } } }).__game;
        g.scene.getScene('Game').player?.setPosition(10 * 16, 14 * 16);
    });
    await page.waitForTimeout(1600);
    await page.screenshot({ path: 'test-results/25-forest-workers.png' });

    // Visit Village South Farm (Mali's Greenhouse + fenced crop plot) at 08:00
    await page.evaluate(async () =>
    {
        const { clock } = await import('/src/game/state/clock.ts');
        clock.restore(1, 8 * 60);
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { restart: (d: object) => void } } } } }).__game;
        g.scene.getScene('Game').scene.restart({ map: 'village', spawn: 'from_library' });
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { mapName?: string } } } }).__game;
        return g.scene.getScene('Game')?.mapName === 'village';
    });
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player?: { setPosition: (x: number, y: number) => void } } } } }).__game;
        g.scene.getScene('Game').player?.setPosition(14 * 16, 22 * 16);
    });
    await page.waitForTimeout(800);
    await page.screenshot({ path: 'test-results/26-mali-village-farm.png' });

    // Visit Mine L1 at 11:00 to verify Thong (Blacksmith & Miner) actively mining ore underground
    await page.evaluate(async () =>
    {
        const { clock } = await import('/src/game/state/clock.ts');
        clock.restore(1, 11 * 60);
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { restart: (d: object) => void } } } } }).__game;
        g.scene.getScene('Game').scene.restart({ map: 'mine', spawn: 'default' });
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { mapName?: string } } } }).__game;
        return g.scene.getScene('Game')?.mapName === 'mine';
    });
    await page.waitForTimeout(800);
    await page.screenshot({ path: 'test-results/27-thong-mine.png' });

    // Visit expanded Village East District (Mine Tunnel & East Forest Road + Mill)
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { restart: (d: object) => void } } } } }).__game;
        g.scene.getScene('Game').scene.restart({ map: 'village', spawn: 'from_mine' });
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { mapName?: string } } } }).__game;
        return g.scene.getScene('Game')?.mapName === 'village';
    });
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player?: { setPosition: (x: number, y: number) => void } } } } }).__game;
        g.scene.getScene('Game').player?.setPosition(55 * 16, 6 * 16);
    });
    await page.waitForTimeout(350);
    await page.screenshot({ path: 'test-results/28-village-east-mine-road.png' });

    // Visit Village General Store at 11:30 to see Dao (Merchant) trading with Mali & Uncle Kham!
    await page.evaluate(async () =>
    {
        const { clock } = await import('/src/game/state/clock.ts');
        clock.restore(1, 11 * 60 + 30);
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { restart: (d: object) => void } } } } }).__game;
        g.scene.getScene('Game').scene.restart({ map: 'village', spawn: 'default' });
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { mapName?: string } } } }).__game;
        return g.scene.getScene('Game')?.mapName === 'village';
    });
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player?: { setPosition: (x: number, y: number) => void } } } } }).__game;
        g.scene.getScene('Game').player?.setPosition(33 * 16, 12 * 16);
    });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: 'test-results/29-village-market-trade.png' });

    // Return to Farm, stand beside the Berry Bush at (10, 12), harvest berries with E, and verify it turns bare
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { restart: (d: object) => void } } } } }).__game;
        g.scene.getScene('Game').scene.restart({ map: 'farm', spawn: 'default' });
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { mapName?: string } } } }).__game;
        return g.scene.getScene('Game')?.mapName === 'farm';
    });
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player?: { setPosition: (x: number, y: number) => void; setFacing: (f: string) => void } } } } }).__game;
        const p = g.scene.getScene('Game').player;
        p?.setPosition(10.5 * 16, 13.5 * 16);
        p?.setFacing('up');
    });
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'test-results/30-berry-bush-ripe.png' });
    await page.keyboard.press('e');
    await page.waitForTimeout(250);
    await page.screenshot({ path: 'test-results/31-berry-bush-bare.png' });

    const berryResult = await page.evaluate(async () =>
    {
        const { hotbar } = await import('/src/game/state/hotbar.ts');
        const { berries } = await import('/src/game/state/berries.ts');
        const { clock } = await import('/src/game/state/clock.ts');
        return { count: hotbar.count('wild_berry'), ripeAfter: berries.isRipe('farm', 10, 12, clock.day) };
    });
    expect(berryResult.count).toBeGreaterThanOrEqual(1);
    expect(berryResult.ripeAfter).toBe(false);

    expect(errors).toEqual([]);
});

test('living NPC ecosystem: Boun saws at sawhorse, Somsi competes for village forage, Kaeo butchers at cabin', async ({ page }) =>
{
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
    page.on('console', msg => { if (msg.type() === 'error') { errors.push(`console.error: ${msg.text()}`); } });

    await startFreshFarm(page);

    // 1. Watch Boun walk up to his Carpenter Sawhorse (29, 16) in his side yard and saw timber at 06:30!
    await page.evaluate(async () =>
    {
        const { clock } = await import('/src/game/state/clock.ts');
        clock.restore(1, 6 * 60 + 30);
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { restart: (d: object) => void } } } } }).__game;
        g.scene.getScene('Game').scene.restart({ map: 'village', spawn: 'default' });
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { mapName?: string } } } }).__game;
        return g.scene.getScene('Game')?.mapName === 'village';
    });
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player?: { setPosition: (x: number, y: number) => void } } } } }).__game;
        // Stand 4 tiles south-east of the Carpenter yard so we observe Boun sawing without interrupting him
        g.scene.getScene('Game').player?.setPosition(34.5 * 16, 21.5 * 16);
    });
    await page.waitForTimeout(3400);
    await page.screenshot({ path: 'test-results/32-boun-sawhorse.png' });

    const bounNearSawhorse = await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { villagers?: { positions: () => { id: string; x: number; y: number }[] } } } } }).__game;
        const boun = g.scene.getScene('Game').villagers?.positions().find(v => v.id === 'boun');
        if (!boun) { return false; }
        const tx = Math.floor(boun.x / 16);
        const ty = Math.floor(boun.y / 16);
        return Math.abs(tx - 29) + Math.abs(ty - 16) <= 2;
    });
    expect(bounNearSawhorse).toBe(true);

    // 2. At 08:30 in Village, Somsi actively walks to and harvests a real wild forageable or ripe berry bush!
    const beforeCounts = await page.evaluate(async () =>
    {
        const { clock } = await import('/src/game/state/clock.ts');
        clock.restore(1, 8 * 60 + 30);
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { restart: (d: object) => void } } } } }).__game;
        g.scene.getScene('Game').scene.restart({ map: 'village', spawn: 'default' });
        return true;
    });
    expect(beforeCounts).toBe(true);
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { mapName?: string } } } }).__game;
        return g.scene.getScene('Game')?.mapName === 'village';
    });
    const initialForage = await page.evaluate(async () =>
    {
        const { berries } = await import('/src/game/state/berries.ts');
        const { clock } = await import('/src/game/state/clock.ts');
        const g = (window as unknown as {
            __game: {
                scene: {
                    getScene: (k: string) => {
                        player?: { setPosition: (x: number, y: number) => void };
                        forage?: { positions: () => { x: number; y: number }[] };
                        level?: { berryBushPositions: () => { x: number; y: number }[] };
                    };
                };
            };
        }).__game;
        const s = g.scene.getScene('Game');
        // Keep player away from Somsi so she patrols freely
        s.player?.setPosition(28 * 16, 25 * 16);
        const ground = s.forage?.positions().length ?? 0;
        const ripe = (s.level?.berryBushPositions() ?? []).filter(b => berries.isRipe('village', b.x, b.y, clock.day)).length;
        return ground + ripe;
    });
    expect(initialForage).toBeGreaterThan(0);

    // Wait up to 9s for Somsi to walk to the nearest village wild item or ripe berry bush and actually collect it!
    await page.waitForFunction(async (startTotal: number) =>
    {
        const { berries } = await import('/src/game/state/berries.ts');
        const { clock } = await import('/src/game/state/clock.ts');
        const g = (window as unknown as {
            __game: {
                scene: {
                    getScene: (k: string) => {
                        forage?: { positions: () => { x: number; y: number }[] };
                        level?: { berryBushPositions: () => { x: number; y: number }[] };
                    };
                };
            };
        }).__game;
        const s = g.scene.getScene('Game');
        const ground = s.forage?.positions().length ?? 0;
        const ripe = (s.level?.berryBushPositions() ?? []).filter(b => berries.isRipe('village', b.x, b.y, clock.day)).length;
        return (ground + ripe) < startTotal;
    }, initialForage, { timeout: 10000 });
    await page.screenshot({ path: 'test-results/33-somsi-foraging.png' });

    // 3. Visit Forest Cabin at 06:30 to see Kaeo working at his Butcher Block & Tanning Rack (19, 10)!
    await page.evaluate(async () =>
    {
        const { clock } = await import('/src/game/state/clock.ts');
        clock.restore(1, 6 * 60 + 30);
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { restart: (d: object) => void } } } } }).__game;
        g.scene.getScene('Game').scene.restart({ map: 'forest', spawn: 'from_village' });
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { mapName?: string } } } }).__game;
        return g.scene.getScene('Game')?.mapName === 'forest';
    });
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player?: { setPosition: (x: number, y: number) => void } } } } }).__game;
        // Stand 4 tiles below the cabin yard so we watch Kaeo butchering without interrupting him
        g.scene.getScene('Game').player?.setPosition(17.5 * 16, 14.5 * 16);
    });
    await page.waitForTimeout(2400);
    await page.screenshot({ path: 'test-results/34-kaeo-tanning-rack.png' });

    const kaeoNearRack = await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { villagers?: { positions: () => { id: string; x: number; y: number }[] } } } } }).__game;
        const kaeo = g.scene.getScene('Game').villagers?.positions().find(v => v.id === 'kaeo');
        if (!kaeo) { return false; }
        const tx = Math.floor(kaeo.x / 16);
        const ty = Math.floor(kaeo.y / 16);
        return Math.abs(tx - 19) + Math.abs(ty - 10) <= 2;
    });
    expect(kaeoNearRack).toBe(true);

    expect(errors).toEqual([]);
});

test('NPC specialty shops & dynamic village economy: dialogue [S] opens Apothecary, buys NPC stock, Carpenter & Hunter shops', async ({ page }) =>
{
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
    page.on('console', msg => { if (msg.type() === 'error') { errors.push(`console.error: ${msg.text()}`); } });

    await startFreshFarm(page);

    // 1. Open Dialogue with Somsi during shop hours (09:00), verify [S] Open Shop launches Somsi's Apothecary!
    const stockBefore = await page.evaluate(async () =>
    {
        const { clock } = await import('/src/game/state/clock.ts');
        const { economy } = await import('/src/game/state/economy.ts');
        clock.restore(1, 9 * 60);
        economy.reset();
        const g = (window as unknown as {
            __game: { scene: { getScene: (k: string) => { scene: { launch: (k: string, d?: object) => void; pause: () => void } } } };
        }).__game;
        const s = g.scene.getScene('Game');
        s.scene.launch('Dialogue', { npc: 'somsi' });
        s.scene.pause();
        return economy.stockOf('apothecary', 'wild_herb');
    });
    await page.waitForFunction(() =>
        (window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('Dialogue'));
    await page.waitForTimeout(250);
    await page.screenshot({ path: 'test-results/35-dialogue-shop-btn.png' });

    // Press 's' to jump directly from Dialogue into Somsi's Apothecary Shop!
    await page.keyboard.press('s');
    await page.waitForFunction(() =>
        (window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('Shop'));
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'test-results/36-somsi-apothecary-shop.png' });

    // Buy row #1 (Wild Herb — NPC Fresh Stock, on Spring -15% SALE!) and verify live stock decrements
    await page.keyboard.press('1');
    await page.waitForTimeout(150);
    const afterBuy = await page.evaluate(async () =>
    {
        const { economy } = await import('/src/game/state/economy.ts');
        const { hotbar } = await import('/src/game/state/hotbar.ts');
        return {
            stock: economy.stockOf('apothecary', 'wild_herb'),
            herbs: hotbar.count('wild_herb'),
        };
    });
    expect(afterBuy.herbs).toBe(1);
    expect(afterBuy.stock).toBe(stockBefore - 1);

    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);

    // 2. Open Boun's Carpenter Shop & capture UI
    await page.evaluate(() =>
    {
        const g = (window as unknown as {
            __game: { scene: { getScene: (k: string) => { scene: { launch: (k: string, d?: object) => void; pause: () => void } } } };
        }).__game;
        const s = g.scene.getScene('Game');
        s.scene.launch('Shop', { shop: 'carpenter' });
        s.scene.pause();
    });
    await page.waitForFunction(() =>
        (window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('Shop'));
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'test-results/37-boun-carpenter-shop.png' });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);

    // 3. Open Kaeo's Ranger Lodge & capture UI
    await page.evaluate(() =>
    {
        const g = (window as unknown as {
            __game: { scene: { getScene: (k: string) => { scene: { launch: (k: string, d?: object) => void; pause: () => void } } } };
        }).__game;
        const s = g.scene.getScene('Game');
        s.scene.launch('Shop', { shop: 'hunter' });
        s.scene.pause();
    });
    await page.waitForFunction(() =>
        (window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('Shop'));
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'test-results/38-kaeo-hunter-shop.png' });

    expect(errors).toEqual([]);
});

test('barn livestock & artisan goods: village pasture herd, Kham Ranch shop, farm barn cows/sheep & Cheese Press', async ({ page }) =>
{
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
    page.on('console', msg => { if (msg.type() === 'error') { errors.push(`console.error: ${msg.text()}`); } });

    await startFreshFarm(page);

    // 1. Visit Village Barn Pasture to see Uncle Kham's grazing Cows & Sheep!
    await page.evaluate(async () =>
    {
        const { clock } = await import('/src/game/state/clock.ts');
        clock.restore(1, 9 * 60);
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { restart: (d: object) => void } } } } }).__game;
        g.scene.getScene('Game').scene.restart({ map: 'village', spawn: 'default' });
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { mapName?: string } } } }).__game;
        return g.scene.getScene('Game')?.mapName === 'village';
    });
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player?: { setPosition: (x: number, y: number) => void } } } } }).__game;
        g.scene.getScene('Game').player?.setPosition(51.5 * 16, 17.5 * 16);
    });
    await page.waitForTimeout(450);
    await page.screenshot({ path: 'test-results/39-kham-barn-pasture.png' });

    // 2. Open Uncle Kham's Ranch Shop & verify UI
    await page.evaluate(() =>
    {
        const g = (window as unknown as {
            __game: { scene: { getScene: (k: string) => { scene: { launch: (k: string, d?: object) => void; pause: () => void } } } };
        }).__game;
        const s = g.scene.getScene('Game');
        s.scene.launch('Shop', { shop: 'ranch' });
        s.scene.pause();
    });
    await page.waitForFunction(() =>
        (window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('Shop'));
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'test-results/40-kham-ranch-shop.png' });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);

    // 3. Return to Farm, unlock Artisan Rancher skill, buy a Cow & Sheep, place Cheese Press & Loom beside the Farm Barn, and craft Artisan Cheese!
    await page.evaluate(async () =>
    {
        const { growth } = await import('/src/game/state/growth.ts');
        const { skills } = await import('/src/game/state/skills.ts');
        const { wallet } = await import('/src/game/state/wallet.ts');
        const { placed } = await import('/src/game/state/placed.ts');
        const { hotbar } = await import('/src/game/state/hotbar.ts');
        growth.gain(3000);
        skills.unlock('wilds_ranch');
        skills.unlock('farm_kitchen');
        skills.unlock('artisan_craft');
        wallet.earn(3000);
        wallet.buy('cow', 1);
        wallet.buy('sheep', 1);
        placed.add('farm', 26, 23, 'cheese_press');
        placed.add('farm', 27, 23, 'loom');
        hotbar.add('milk', 1);
        hotbar.add('wool', 1);
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { restart: (d: object) => void } } } } }).__game;
        g.scene.getScene('Game').scene.restart({ map: 'farm', spawn: 'default' });
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { mapName?: string } } } }).__game;
        return g.scene.getScene('Game')?.mapName === 'farm';
    });
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player?: { setPosition: (x: number, y: number) => void } } } } }).__game;
        g.scene.getScene('Game').player?.setPosition(30 * 16, 25.5 * 16);
    });
    await page.waitForTimeout(450);
    await page.screenshot({ path: 'test-results/41-farm-barn-livestock.png' });

    // Open Cheese Press UI and craft Milk -> Artisan Cheese
    await page.evaluate(() =>
    {
        const g = (window as unknown as {
            __game: { scene: { getScene: (k: string) => { scene: { launch: (k: string, d?: object) => void; pause: () => void } } } };
        }).__game;
        const s = g.scene.getScene('Game');
        s.scene.launch('Crafting', { cheesePress: true });
        s.scene.pause();
    });
    await page.waitForFunction(() =>
        (window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('Crafting'));
    await page.waitForTimeout(180);
    await page.screenshot({ path: 'test-results/42-cheese-press-ui.png' });
    await page.keyboard.press('1');
    await page.waitForTimeout(150);

    const cheeseCount = await page.evaluate(async () =>
    {
        const { hotbar } = await import('/src/game/state/hotbar.ts');
        return hotbar.count('cheese');
    });
    expect(cheeseCount).toBe(1);

    expect(errors).toEqual([]);
});

test('equipment slots, beach pier trader, world map, and mine abyss obsidian golem boss', async ({ page }) =>
{
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
    page.on('console', msg => { if (msg.type() === 'error') { errors.push(`console.error: ${msg.text()}`); } });

    await startFreshFarm(page);

    // 1. Equip Ocean Striders + Glow Ring, give Iridium Sword, open Inventory & inspect Equipment UI
    const equipState = await page.evaluate(async () =>
    {
        const { equipment } = await import('/src/game/state/equipment.ts');
        const { hotbar } = await import('/src/game/state/hotbar.ts');
        const { stats } = await import('/src/game/state/stats.ts');
        equipment.equip('ocean_striders');
        equipment.equip('glow_ring');
        hotbar.add('iridium_sword', 1);
        hotbar.add('iridium_band', 1);
        hotbar.add('seafood_platter', 2);
        return {
            boots: equipment.boots,
            ring: equipment.ring,
            glow: equipment.glowRadius,
            walkFactor: stats.walkFactor,
        };
    });
    expect(equipState.boots).toBe('ocean_striders');
    expect(equipState.ring).toBe('glow_ring');
    expect(equipState.glow).toBeGreaterThanOrEqual(80);
    expect(equipState.walkFactor).toBeGreaterThan(1.15);

    await page.keyboard.press('i');
    await page.waitForFunction(() =>
        (window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('Inventory'));
    await page.waitForTimeout(220);
    await page.screenshot({ path: 'test-results/43-inventory-equipment.png' });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);

    // 2. Travel to Beach & Pier, verify map + sand forageables + open Pier Trader shop
    await page.evaluate(async () =>
    {
        const { clock } = await import('/src/game/state/clock.ts');
        clock.restore(1, 10 * 60);
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { restart: (d: object) => void } } } } }).__game;
        g.scene.getScene('Game').scene.restart({ map: 'beach', spawn: 'default' });
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { mapName?: string } } } }).__game;
        return g.scene.getScene('Game')?.mapName === 'beach';
    });
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player?: { setPosition: (x: number, y: number) => void } } } } }).__game;
        g.scene.getScene('Game').player?.setPosition(19.5 * 16, 10.5 * 16);
    });
    await page.waitForTimeout(450);
    await page.screenshot({ path: 'test-results/44-beach-pier.png' });

    // Also inspect the Wooden Pier tip, water pilings, moored fishing rowboat & deep ocean waves
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player?: { setPosition: (x: number, y: number) => void } } } } }).__game;
        g.scene.getScene('Game').player?.setPosition(10.5 * 16, 16.5 * 16);
    });
    await page.waitForTimeout(350);
    await page.screenshot({ path: 'test-results/44b-beach-pier-ocean.png' });

    const beachForageCount = await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { forageSpots: () => unknown[] } } } }).__game;
        return g.scene.getScene('Game').forageSpots().length;
    });
    expect(beachForageCount).toBeGreaterThanOrEqual(4);

    // Open Pier Trader shop UI
    await page.evaluate(() =>
    {
        const g = (window as unknown as {
            __game: { scene: { getScene: (k: string) => { scene: { launch: (k: string, d?: object) => void; pause: () => void } } } };
        }).__game;
        const s = g.scene.getScene('Game');
        s.scene.launch('Shop', { shop: 'pier' });
        s.scene.pause();
    });
    await page.waitForFunction(() =>
        (window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('Shop'));
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'test-results/45-pier-trader-shop.png' });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);

    // 3. Descend to Mine L3 Abyss wearing Glow Ring and inspect Obsidian Golem Boss + Iridium/Diamond chamber
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { restart: (d: object) => void } } } } }).__game;
        g.scene.getScene('Game').scene.restart({ map: 'mine_abyss', spawn: 'default' });
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { mapName?: string } } } }).__game;
        return g.scene.getScene('Game')?.mapName === 'mine_abyss';
    });
    await page.waitForTimeout(350);

    // Move near the Obsidian Golem boss so both the player's Glow Ring illumination and the boss are clearly visible!
    const bossFound = await page.evaluate(() =>
    {
        const g = (window as unknown as {
            __game: {
                scene: {
                    getScene: (k: string) => {
                        player?: { setPosition: (x: number, y: number) => void };
                        beasts?: { living: () => { def: { id: string }; mind: { x: number; y: number } }[] };
                    };
                };
            };
        }).__game;
        const s = g.scene.getScene('Game');
        const golem = s.beasts?.living().find(b => b.def.id === 'obsidian_golem');
        if (!golem) { return false; }
        s.player?.setPosition(golem.mind.x - 42, golem.mind.y + 8);
        return true;
    });
    expect(bossFound).toBe(true);
    await page.waitForTimeout(450);
    await page.screenshot({ path: 'test-results/46-mine-abyss-boss.png' });

    // Open World Map to inspect all 10 regions cleanly laid out
    await page.keyboard.press('m');
    await page.waitForFunction(() =>
        (window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('Map'));
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'test-results/47-world-map-10-regions.png' });

    expect(errors).toEqual([]);
});

test('expanded 96x54 Grand Village: full overview, Festival Plaza, Crystal Lake, and East Creek', async ({ page }) =>
{
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
    page.on('console', msg => { if (msg.type() === 'error') { errors.push(`console.error: ${msg.text()}`); } });

    await startFreshFarm(page);

    await page.evaluate(async () =>
    {
        const { clock } = await import('/src/game/state/clock.ts');
        clock.restore(1, 10 * 60);
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { restart: (d: object) => void } } } } }).__game;
        g.scene.getScene('Game').scene.restart({ map: 'village', spawn: 'default' });
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { mapName?: string } } } }).__game;
        return g.scene.getScene('Game')?.mapName === 'village';
    });

    const dims = await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { level?: { cols: number; rows: number } } } } }).__game;
        return { cols: g.scene.getScene('Game').level?.cols, rows: g.scene.getScene('Game').level?.rows };
    });
    expect(dims).toEqual({ cols: 96, rows: 54 });

    // 1. South-Central Grand Festival Plaza
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player?: { setPosition: (x: number, y: number) => void } } } } }).__game;
        g.scene.getScene('Game').player?.setPosition(32.5 * 16, 38.5 * 16);
    });
    await page.waitForTimeout(350);
    await page.screenshot({ path: 'test-results/49-village-festival-plaza.png' });

    // 2. South-East Crystal Village Lake & Wooden Pier / Bridge (stand on the wooden pier)
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player?: { setPosition: (x: number, y: number) => void } } } } }).__game;
        g.scene.getScene('Game').player?.setPosition(56.5 * 16, 34.5 * 16);
    });
    await page.waitForTimeout(350);
    await page.screenshot({ path: 'test-results/50-village-crystal-lake.png' });

    // 3. East Wing Duck Creek & Craftsman Cottages (stand on the wooden footbridge)
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player?: { setPosition: (x: number, y: number) => void } } } } }).__game;
        g.scene.getScene('Game').player?.setPosition(77.5 * 16, 22.5 * 16);
    });
    await page.waitForTimeout(350);
    await page.screenshot({ path: 'test-results/51-village-east-creek.png' });

    // 4. Full zoomed-out 96x54 Grand Village aerial overview
    await page.evaluate(() =>
    {
        const g = (window as unknown as {
            __game: {
                scene: {
                    getScene: (k: string) => {
                        cameras?: { main: { stopFollow: () => void; setZoom: (z: number) => void; centerOn: (x: number, y: number) => void } };
                    };
                    setVisible?: (v: boolean, k: string) => void;
                    getSceneByKey?: unknown;
                };
            };
        }).__game;
        const ui = g.scene.getScene('UI') as unknown as { scene: { setVisible: (v: boolean) => void } };
        ui?.scene.setVisible(false);
        const cam = g.scene.getScene('Game').cameras!.main;
        cam.stopFollow();
        cam.setZoom(0.6);
        cam.centerOn(48 * 16, 27 * 16);
    });
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'test-results/48-village-96x54-overview.png' });

    expect(errors).toEqual([]);
});

test('village guards & goblin raid night: 2 day patrols with warning, 5 night torch guards fighting Wave 1 goblins', async ({ page }) =>
{
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
    page.on('console', msg => { if (msg.type() === 'error') { errors.push(`console.error: ${msg.text()}`); } });

    await startFreshFarm(page);

    // 1. Day 3 at 09:00 (Blood Night warning + 2 daytime Village Guards patrolling!)
    await page.evaluate(async () =>
    {
        const { clock } = await import('/src/game/state/clock.ts');
        clock.restore(3, 9 * 60);
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { restart: (d: object) => void } } } } }).__game;
        g.scene.getScene('Game').scene.restart({ map: 'village', spawn: 'default' });
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { mapName?: string } } } }).__game;
        return g.scene.getScene('Game')?.mapName === 'village';
    });

    const dayInfo = await page.evaluate(() =>
    {
        const g = (window as unknown as {
            __game: {
                scene: {
                    getScene: (k: string) => {
                        player?: { setPosition: (x: number, y: number) => void };
                        guards?: { count: number; snapshot: () => { id: string; x: number; y: number }[] };
                    };
                };
            };
        }).__game;
        const s = g.scene.getScene('Game');
        const snap = s.guards?.snapshot() ?? [];
        if (snap[0]) { s.player?.setPosition(snap[0].x + 28, snap[0].y + 8); }
        return { count: s.guards?.count ?? 0 };
    });
    expect(dayInfo.count).toBe(2);
    await page.waitForTimeout(350);
    await page.screenshot({ path: 'test-results/52-village-day-guards.png' });

    // 2. Day 3 at 19:05 (Night Watch: 5 torch-bearing Guards + Wave 1 Goblin Raid!)
    await page.evaluate(async () =>
    {
        const { clock } = await import('/src/game/state/clock.ts');
        clock.restore(3, 19 * 60 + 5);
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as {
            __game: {
                scene: {
                    getScene: (k: string) => {
                        guards?: { count: number };
                        beasts?: { livingRaiders: () => unknown[] };
                    };
                };
            };
        }).__game;
        const s = g.scene.getScene('Game');
        return (s.guards?.count ?? 0) === 5 && (s.beasts?.livingRaiders().length ?? 0) >= 4;
    });

    // Position player near East Forest Gate (89, 10) to witness Guard Phet with torch clashing with Wave 1 Goblins!
    await page.evaluate(() =>
    {
        const g = (window as unknown as {
            __game: { scene: { getScene: (k: string) => { player?: { setPosition: (x: number, y: number) => void } } } };
        }).__game;
        g.scene.getScene('Game').player?.setPosition(87.5 * 16, 11.5 * 16);
    });
    await page.waitForTimeout(650);
    await page.screenshot({ path: 'test-results/53-village-night-goblin-raid.png' });

    const nightCheck = await page.evaluate(() =>
    {
        const g = (window as unknown as {
            __game: {
                scene: {
                    getScene: (k: string) => {
                        guards?: { count: number; lights: () => unknown[] };
                        beasts?: { livingRaiders: () => unknown[] };
                    };
                };
            };
        }).__game;
        const s = g.scene.getScene('Game');
        return {
            guards: s.guards?.count ?? 0,
            torches: s.guards?.lights().length ?? 0,
            raiders: s.beasts?.livingRaiders().length ?? 0,
        };
    });
    expect(nightCheck.guards).toBe(5);
    expect(nightCheck.torches).toBeGreaterThanOrEqual(4);
    expect(nightCheck.raiders).toBeGreaterThanOrEqual(1);

    expect(errors).toEqual([]);
});

test('village defenses, guard armory, house lv2 indoor kitchen & villager heart events', async ({ page }) =>
{
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
    page.on('console', msg => { if (msg.type() === 'error') { errors.push(`console.error: ${msg.text()}`); } });

    await startFreshFarm(page);

    // 1. Open Thong's Blacksmith UI and upgrade Village Guards to Tier 1 (Iron Guard)
    await page.evaluate(async () =>
    {
        const { wallet } = await import('/src/game/state/wallet.ts');
        const { hotbar } = await import('/src/game/state/hotbar.ts');
        wallet.earn(3000);
        hotbar.add('iron_bar', 5);
        hotbar.add('goblin_tooth', 4);
        const g = (window as unknown as {
            __game: { scene: { getScene: (k: string) => { scene: { launch: (k: string, d?: object) => void; pause: () => void } } } };
        }).__game;
        const s = g.scene.getScene('Game');
        s.scene.launch('Smith');
        s.scene.pause();
    });
    await page.waitForFunction(() =>
        (window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('Smith'));
    await page.waitForTimeout(200);
    await page.keyboard.press('9'); // Upgrade Village Guards to Iron Guard!
    await page.waitForTimeout(180);
    await page.screenshot({ path: 'test-results/54-smith-guard-armory.png' });

    const guardTier = await page.evaluate(async () =>
    {
        const { guardUpgrades } = await import('/src/game/state/guardUpgrades.ts');
        return guardUpgrades.tier;
    });
    expect(guardTier).toBe(1);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);

    // 2. Place Arrow Watchtower & Spike Barricade at Village East Gate during Goblin Raid Night (Day 3, 19:05)
    await page.evaluate(async () =>
    {
        const { clock } = await import('/src/game/state/clock.ts');
        const { placed } = await import('/src/game/state/placed.ts');
        clock.restore(3, 19 * 60 + 5);
        placed.add('village', 86, 9, 'watchtower');
        placed.add('village', 87, 10, 'spike_barricade');
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { restart: (d: object) => void } } } } }).__game;
        g.scene.getScene('Game').scene.restart({ map: 'village', spawn: 'default' });
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { mapName?: string } } } }).__game;
        return g.scene.getScene('Game')?.mapName === 'village';
    });
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player?: { setPosition: (x: number, y: number) => void } } } } }).__game;
        g.scene.getScene('Game').player?.setPosition(85.5 * 16, 11.5 * 16);
    });
    await page.waitForTimeout(700);
    await page.screenshot({ path: 'test-results/55-village-watchtower-barricade.png' });

    // 3. Upgrade Farmhouse to Lv 2 via house state, enter spacious house_lv2 & inspect Indoor Kitchen!
    const houseLvl = await page.evaluate(async () =>
    {
        const { hotbar } = await import('/src/game/state/hotbar.ts');
        const { house } = await import('/src/game/state/house.ts');
        hotbar.add('wood', 40);
        hotbar.add('stone', 15);
        house.upgrade();
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { restart: (d: object) => void } } } } }).__game;
        g.scene.getScene('Game').scene.restart({ map: house.mapName, spawn: 'door' });
        return house.level;
    });
    expect(houseLvl).toBe(2);
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { mapName?: string } } } }).__game;
        return g.scene.getScene('Game')?.mapName === 'house_lv2';
    });
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player?: { setPosition: (x: number, y: number) => void } } } } }).__game;
        g.scene.getScene('Game').player?.setPosition(6.5 * 16, 6.5 * 16);
    });
    await page.waitForTimeout(350);
    await page.screenshot({ path: 'test-results/56-house-lv2-kitchen.png' });

    // 4. Trigger Mali's 2-Heart Event in Dialogue, capture golden Heart Event UI, and verify Pumpkin Seeds gift!
    await page.evaluate(async () =>
    {
        const { social } = await import('/src/game/state/social.ts');
        social.addFriendship('mali', 4);
        const g = (window as unknown as {
            __game: { scene: { getScene: (k: string) => { scene: { launch: (k: string, d?: object) => void; pause: () => void } } } };
        }).__game;
        const s = g.scene.getScene('Game');
        s.scene.launch('Dialogue', { npc: 'mali' });
        s.scene.pause();
    });
    await page.waitForFunction(() =>
        (window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('Dialogue'));
    await page.keyboard.press('Space'); // finish typing line 1 cleanly
    await page.waitForTimeout(180);
    await page.screenshot({ path: 'test-results/57-villager-heart-event.png' });

    // Advance through remaining Heart Event lines to claim reward
    for (let i = 0; i < 4; i++)
    {
        await page.keyboard.press('Space');
        await page.waitForTimeout(100);
    }

    const heartGift = await page.evaluate(async () =>
    {
        const { hotbar } = await import('/src/game/state/hotbar.ts');
        return hotbar.count('pumpkin_seeds');
    });
    expect(heartGift).toBe(4);

    expect(errors).toEqual([]);
});

test('companion pets: adopt, upgrade, dog scent tracker, bird eagle eye zoom, and home bed respawn', async ({ page }) =>
{
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
    page.on('console', msg => { if (msg.type() === 'error') { errors.push(`console.error: ${msg.text()}`); } });

    await startFreshFarm(page);

    // 1. Open Companion Pets UI, adopt Valley Hound for free, upgrade to Lv 2, and capture UI screenshot
    const adoptInfo = await page.evaluate(async () =>
    {
        const { pets } = await import('/src/game/state/pets.ts');
        const { wallet } = await import('/src/game/state/wallet.ts');
        const { hotbar } = await import('/src/game/state/hotbar.ts');
        wallet.earn(1200);
        hotbar.add('boar_meat', 4);
        const a = pets.adopt('dog');
        const u = pets.upgrade('dog');
        const g = (window as unknown as {
            __game: { scene: { getScene: (k: string) => { scene: { launch: (k: string) => void; pause: () => void } } } };
        }).__game;
        const s = g.scene.getScene('Game');
        s.scene.launch('Pets');
        s.scene.pause();
        return { adopted: a.ok, upgraded: u.ok, lv: pets.levelOf('dog'), active: pets.activeId };
    });
    expect(adoptInfo).toEqual({ adopted: true, upgraded: true, lv: 2, active: 'dog' });
    await page.waitForFunction(() =>
        (window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('Pets'));
    await page.waitForTimeout(220);
    await page.screenshot({ path: 'test-results/58-pets-ui.png' });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(160);

    // 1b. Press [I] Backpack -> verify Companion Pet summary card & Pets tab inside the [I] menu!
    await page.keyboard.press('i');
    await page.waitForFunction(() =>
        (window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('Inventory'));
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'test-results/64-inventory-with-pet.png' });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(160);

    // 2. Click the far-left [R] Pet Skill button to activate Dog's Scent Tracker on Farm -> verify forage radar pings & Pet HUD badge
    const box = await page.locator('canvas').boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.click(box!.x + (44 / 960) * box!.width, box!.y + (500 / 540) * box!.height);
    await page.waitForTimeout(350);
    const dogState = await page.evaluate(() =>
    {
        const g = (window as unknown as {
            __game: { scene: { getScene: (k: string) => { pet: { snapshot: () => { activeId: string; alive: boolean; skillActiveMs: number } } } } };
        }).__game;
        return g.scene.getScene('Game').pet.snapshot();
    });
    expect(dogState.activeId).toBe('dog');
    expect(dogState.alive).toBe(true);
    expect(dogState.skillActiveMs).toBeGreaterThan(5000);
    await page.screenshot({ path: 'test-results/59-pet-dog-scent-skill.png' });

    // 2b. Stand still >2.2s -> verify Dog sits down playfully wagging its tail!
    await page.waitForTimeout(2350);
    const sitState = await page.evaluate(() =>
    {
        const g = (window as unknown as {
            __game: { scene: { getScene: (k: string) => { pet: { snapshot: () => { animState: string } } } } };
        }).__game;
        return g.scene.getScene('Game').pet.snapshot();
    });
    expect(sitState.animState).toBe('sit');
    await page.screenshot({ path: 'test-results/62-pet-dog-sit-wag.png' });

    // 2c. Assist-attack straw dummy -> verify Dog leaps with pounce-bite attack animation!
    await page.evaluate(() =>
    {
        const g = (window as unknown as {
            __game: {
                scene: {
                    getScene: (k: string) => {
                        player: { setPosition: (x: number, y: number) => void };
                        beasts: { living: () => { id: string; mind: { x: number; y: number } }[] };
                        pet: { assist: (id: string) => void };
                    };
                };
            };
        }).__game;
        const s = g.scene.getScene('Game');
        const dummy = s.beasts.living()[0];
        if (dummy)
        {
            s.player.setPosition(dummy.mind.x + 28, dummy.mind.y);
            s.pet.assist(dummy.id);
        }
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as {
            __game: { scene: { getScene: (k: string) => { pet: { snapshot: () => { animState: string } } } } };
        }).__game;
        return g.scene.getScene('Game').pet.snapshot().animState === 'attack';
    }, undefined, { timeout: 5000 });
    await page.screenshot({ path: 'test-results/63-pet-dog-attack.png' });

    // 2d. Adopt Nimble Cat -> stand still >2.2s to verify grooming idle + claw-pounce attack!
    await page.evaluate(async () =>
    {
        const { pets } = await import('/src/game/state/pets.ts');
        const { wallet } = await import('/src/game/state/wallet.ts');
        wallet.earn(1000);
        pets.adopt('cat');
    });
    await page.waitForTimeout(2450);
    const catGroom = await page.evaluate(() =>
    {
        const g = (window as unknown as {
            __game: { scene: { getScene: (k: string) => { pet: { snapshot: () => { activeId: string; animState: string } } } } };
        }).__game;
        return g.scene.getScene('Game').pet.snapshot();
    });
    expect(catGroom).toMatchObject({ activeId: 'cat', animState: 'groom' });
    await page.screenshot({ path: 'test-results/65-pet-cat-groom.png' });

    await page.evaluate(() =>
    {
        const g = (window as unknown as {
            __game: {
                scene: {
                    getScene: (k: string) => {
                        beasts: { living: () => { id: string }[] };
                        pet: { assist: (id: string) => void };
                    };
                };
            };
        }).__game;
        const s = g.scene.getScene('Game');
        if (s.beasts.living()[0]) { s.pet.assist(s.beasts.living()[0].id); }
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as {
            __game: { scene: { getScene: (k: string) => { pet: { snapshot: () => { animState: string } } } } };
        }).__game;
        return g.scene.getScene('Game').pet.snapshot().animState === 'attack';
    }, undefined, { timeout: 5000 });
    await page.screenshot({ path: 'test-results/66-pet-cat-attack.png' });

    // 3. Adopt Valley Falcon (Bird), stand still -> verify perched idle, then Eagle Eye zoom & dive attack!
    await page.evaluate(async () =>
    {
        const { pets } = await import('/src/game/state/pets.ts');
        pets.adopt('bird');
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as {
            __game: { scene: { getScene: (k: string) => { pet: { snapshot: () => { activeId: string; animState: string } } } } };
        }).__game;
        const snap = g.scene.getScene('Game').pet.snapshot();
        return snap.activeId === 'bird' && snap.animState === 'perch';
    }, undefined, { timeout: 6000 });
    await page.screenshot({ path: 'test-results/67-pet-bird-perch.png' });

    await page.keyboard.press('r');
    await page.waitForTimeout(550);
    const birdState = await page.evaluate(() =>
    {
        const g = (window as unknown as {
            __game: { scene: { getScene: (k: string) => { pet: { snapshot: () => { activeId: string; zoom: number; skillActiveMs: number } } } } };
        }).__game;
        return g.scene.getScene('Game').pet.snapshot();
    });
    expect(birdState.activeId).toBe('bird');
    expect(birdState.skillActiveMs).toBeGreaterThan(5000);
    expect(birdState.zoom).toBeLessThan(2.5);
    await page.screenshot({ path: 'test-results/60-pet-bird-eagle-eye.png' });

    await page.evaluate(() =>
    {
        const g = (window as unknown as {
            __game: {
                scene: {
                    getScene: (k: string) => {
                        beasts: { living: () => { id: string }[] };
                        pet: { assist: (id: string) => void };
                    };
                };
            };
        }).__game;
        const s = g.scene.getScene('Game');
        if (s.beasts.living()[0]) { s.pet.assist(s.beasts.living()[0].id); }
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as {
            __game: { scene: { getScene: (k: string) => { pet: { snapshot: () => { animState: string } } } } };
        }).__game;
        return g.scene.getScene('Game').pet.snapshot().animState === 'attack';
    }, undefined, { timeout: 5000 });
    await page.screenshot({ path: 'test-results/68-pet-bird-dive-attack.png' });

    // 4. Knock pet down to 0 HP -> enter House -> verify pet is curled up sleeping (Zzz) on the Home Pet Bed with respawn countdown!
    await page.evaluate(async () =>
    {
        const { pets } = await import('/src/game/state/pets.ts');
        pets.select('dog');
        pets.hurt(999);
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { restart: (d: object) => void } } } } }).__game;
        g.scene.getScene('Game').scene.restart({ map: 'house', spawn: 'door' });
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { mapName?: string } } } }).__game;
        return g.scene.getScene('Game')?.mapName === 'house';
    });
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player?: { setPosition: (x: number, y: number) => void } } } } }).__game;
        g.scene.getScene('Game').player?.setPosition(11.5 * 16, 10.5 * 16);
    });
    await page.waitForTimeout(400);
    const bedState = await page.evaluate(() =>
    {
        const g = (window as unknown as {
            __game: { scene: { getScene: (k: string) => { pet: { snapshot: () => { respawning: boolean; respawnMs: number; sleepingOnBed: boolean } } } } };
        }).__game;
        return g.scene.getScene('Game').pet.snapshot();
    });
    expect(bedState.respawning).toBe(true);
    expect(bedState.respawnMs).toBeGreaterThan(40000);
    expect(bedState.sleepingOnBed).toBe(true);
    await page.screenshot({ path: 'test-results/61-pet-home-bed-respawn.png' });

    expect(errors).toEqual([]);
});

test('world art overhaul: market stalls, waterfalls, stone bridges, greenhouse & fruit trees', async ({ page }) =>
{
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
    page.on('console', msg => { if (msg.type() === 'error') { errors.push(`console.error: ${msg.text()}`); } });

    await startFreshFarm(page);

    // 1. Farm: Greenhouse (unlocked via Boun), Apple & Orange Fruit Trees, Flower Boxes & Props
    const unlockOk = await page.evaluate(async () =>
    {
        const { wallet } = await import('/src/game/state/wallet.ts');
        const { hotbar } = await import('/src/game/state/hotbar.ts');
        const { greenhouse } = await import('/src/game/state/greenhouse.ts');
        const { fruitTrees } = await import('/src/game/state/fruitTrees.ts');
        wallet.earn(2000);
        hotbar.add('wood', 30);
        hotbar.add('stone', 20);
        const res = greenhouse.unlock();
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { restart: (d: object) => void } } } } }).__game;
        g.scene.getScene('Game').scene.restart({ map: 'farm', spawn: 'default' });
        return { unlocked: res.ok, farmTrees: fruitTrees.onMap('farm').length };
    });
    expect(unlockOk.unlocked).toBe(true);
    expect(unlockOk.farmTrees).toBe(4);
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { mapName?: string } } } }).__game;
        return g.scene.getScene('Game')?.mapName === 'farm';
    });
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player?: { setPosition: (x: number, y: number) => void } } } } }).__game;
        g.scene.getScene('Game').player?.setPosition(13.5 * 16, 8.8 * 16);
    });
    await page.waitForTimeout(450);
    await page.screenshot({ path: 'test-results/69-farm-greenhouse-orchard-props.png' });

    // 2. Enter Greenhouse interior, till & plant crops indoors
    await page.evaluate(async () =>
    {
        const { soil } = await import('/src/game/state/soil.ts');
        for (let x = 5; x <= 11; x++)
        {
            soil.till('greenhouse', x, 6);
            soil.water('greenhouse', x, 6);
            soil.plant('greenhouse', x, 6, x % 2 === 0 ? 'tomato' : 'pumpkin');
        }
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { restart: (d: object) => void } } } } }).__game;
        g.scene.getScene('Game').scene.restart({ map: 'greenhouse', spawn: 'door' });
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { mapName?: string } } } }).__game;
        return g.scene.getScene('Game')?.mapName === 'greenhouse';
    });
    await page.waitForTimeout(400);
    await page.screenshot({ path: 'test-results/70-greenhouse-interior.png' });

    // 3. Village Festival Plaza Market (3 stalls, cobblestone, tables, benches, barrels)
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { restart: (d: object) => void } } } } }).__game;
        g.scene.getScene('Game').scene.restart({ map: 'village', spawn: 'default' });
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { mapName?: string } } } }).__game;
        return g.scene.getScene('Game')?.mapName === 'village';
    });
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player?: { setPosition: (x: number, y: number) => void } } } } }).__game;
        g.scene.getScene('Game').player?.setPosition(32.5 * 16, 36.2 * 16);
    });
    await page.waitForTimeout(450);
    await page.screenshot({ path: 'test-results/71-village-festival-market.png' });

    // 4. Village Crystal Lake Waterfall & Stone Arch Bridge
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player?: { setPosition: (x: number, y: number) => void } } } } }).__game;
        g.scene.getScene('Game').player?.setPosition(51.0 * 16, 35.5 * 16);
    });
    await page.waitForTimeout(450);
    await page.screenshot({ path: 'test-results/72-village-crystal-lake-waterfall.png' });

    // 5. Forest Woodland Pond Waterfall + Stone Arch Bridge + Mossy Log
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { restart: (d: object) => void } } } } }).__game;
        g.scene.getScene('Game').scene.restart({ map: 'forest', spawn: 'default' });
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { mapName?: string } } } }).__game;
        return g.scene.getScene('Game')?.mapName === 'forest';
    });
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player?: { setPosition: (x: number, y: number) => void } } } } }).__game;
        g.scene.getScene('Game').player?.setPosition(30.0 * 16, 20.5 * 16);
    });
    await page.waitForTimeout(450);
    await page.screenshot({ path: 'test-results/73-forest-waterfall-bridge-logs.png' });

    // 6. Beach Coastal Fishmonger Stall, Barrels & Ocean
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { restart: (d: object) => void } } } } }).__game;
        g.scene.getScene('Game').scene.restart({ map: 'beach', spawn: 'default' });
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { mapName?: string } } } }).__game;
        return g.scene.getScene('Game')?.mapName === 'beach';
    });
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { player?: { setPosition: (x: number, y: number) => void } } } } }).__game;
        g.scene.getScene('Game').player?.setPosition(19.5 * 16, 8.2 * 16);
    });
    await page.waitForTimeout(450);
    await page.screenshot({ path: 'test-results/74-beach-fish-market-props.png' });

    expect(errors).toEqual([]);
});

test('combat skill tree, skill-gated weapons, hotbar locks & [V] active skill', async ({ page }) =>
{
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
    page.on('console', msg => { if (msg.type() === 'error') { errors.push(`console.error: ${msg.text()}`); } });

    await startFreshFarm(page);

    // Give player locked Sword, Bow & bonus SP so we can see hotbar lock badges before unlocking
    await page.evaluate(async () =>
    {
        const { hotbar } = await import('/src/game/state/hotbar.ts');
        const { growth } = await import('/src/game/state/growth.ts');
        const { wallet } = await import('/src/game/state/wallet.ts');
        hotbar.add('sword', 1);
        hotbar.add('bow', 1);
        hotbar.add('arrow', 10);
        growth.gain(250); // Lv 3 -> 3 SP total
        wallet.earn(400);
        // Select the locked Sword slot to show the lock message above the hotbar
        const idx = hotbar.slots.findIndex(s => s?.id === 'sword');
        if (idx >= 0) { hotbar.select(idx); }
    });
    await page.waitForTimeout(250);
    await page.screenshot({ path: 'test-results/75-hotbar-locked-weapons.png' });

    // Verify [C] Crafting menu shows 🔒 locked recipes and blocks crafting before unlocking the Skill node
    await page.evaluate(async () =>
    {
        const { hotbar } = await import('/src/game/state/hotbar.ts');
        hotbar.add('wood', 20);
        hotbar.add('stone', 20);
    });
    await page.keyboard.press('c');
    await page.waitForFunction(() =>
        (window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('Crafting'));
    await page.waitForTimeout(160);
    await page.keyboard.press('1'); // Attempt to craft locked recipe #1 -> blocked with red skill requirement message
    await page.waitForTimeout(160);
    await page.screenshot({ path: 'test-results/75b-crafting-locked-recipes.png' });
    const blockedCraftCount = await page.evaluate(async () =>
    {
        const { hotbar } = await import('/src/game/state/hotbar.ts');
        return hotbar.count('chest') + hotbar.count('campfire');
    });
    expect(blockedCraftCount).toBe(0);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);

    // Open Unified DAG Skill & Tech Tree via [K]
    await page.keyboard.press('k');
    await page.waitForFunction(() =>
        (window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('Skills'));
    await page.waitForTimeout(220);
    await page.screenshot({ path: 'test-results/76-skill-tree-initial.png' });

    // Unlock Woodcraft & Camp (default selected Root), then ArrowRight -> Blade & Spear Basics, then ArrowDown -> Whirlwind Cleave
    await page.keyboard.press('Enter');
    await page.waitForTimeout(140);
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(100);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(140);
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(100);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(220);
    await page.screenshot({ path: 'test-results/77-skill-tree-unlocked-whirlwind.png' });

    const treeState = await page.evaluate(async () =>
    {
        const { skills } = await import('/src/game/state/skills.ts');
        return {
            hasCampfire: skills.canUseItem('campfire'),
            hasSword: skills.canUseItem('sword'),
            hasBow: skills.canUseItem('bow'),
            active: skills.activeSkillId,
            spent: skills.spentPoints,
        };
    });
    expect(treeState.hasCampfire).toBe(true);
    expect(treeState.hasSword).toBe(true);
    expect(treeState.hasBow).toBe(false);
    expect(treeState.active).toBe('whirlwind_slash');
    expect(treeState.spent).toBe(3);

    // Close Skill Tree via [K] -> verify Sword unlocked on hotbar while Bow stays locked, and [V] HUD button is READY
    await page.keyboard.press('k');
    await page.waitForFunction(() =>
        !(window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('Skills'));
    await page.waitForTimeout(250);

    // Trigger [V] Whirlwind Cleave right in the farm yard and capture the 360° spin FX + HUD cooldown!
    await page.keyboard.press('v');
    await page.waitForTimeout(90);
    await page.screenshot({ path: 'test-results/78-whirlwind-active-cast-hud.png' });

    const cdAfterCast = await page.evaluate(async () =>
    {
        const { skills } = await import('/src/game/state/skills.ts');
        return skills.cooldownRemainingMs;
    });
    expect(cdAfterCast).toBeGreaterThan(5000);

    expect(errors).toEqual([]);
});

test('power buff & aura release [B]: clean Lv 1 HUD, Inner Focus unlock, Crimson Berserk & Skill Tree equip', async ({ page }) =>
{
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
    page.on('console', msg => { if (msg.type() === 'error') { errors.push(`console.error: ${msg.text()}`); } });

    await startFreshFarm(page);

    // 1. At Lv 1, bottom-right HUD has NO [B] or duplicate [K] button, and pressing [B] is blocked until Inner Focus is unlocked
    await page.screenshot({ path: 'test-results/79a-clean-lv1-hud.png' });
    await page.keyboard.press('b');
    await page.waitForTimeout(180);
    const lv1Buff = await page.evaluate(async () =>
    {
        const { buffs } = await import('/src/game/state/buffs.ts');
        const { skills } = await import('/src/game/state/skills.ts');
        return { activeBuff: buffs.activePowerBuff?.kind ?? null, equipped: skills.activeBuffSkillId };
    });
    expect(lv1Buff.activeBuff).toBeNull();
    expect(lv1Buff.equipped).toBeNull();

    // 2. Unlock Inner Focus via the DAG Skill Tree -> [B] HUD button appears and pressing [B] unleashes Inner Focus!
    await page.evaluate(async () =>
    {
        const { growth } = await import('/src/game/state/growth.ts');
        const { skills } = await import('/src/game/state/skills.ts');
        growth.gain(1000);
        skills.unlock('sword_mastery');
        skills.unlock('whirlwind_slash');
        skills.unlock('inner_focus');
    });
    await page.waitForTimeout(140);
    await page.keyboard.press('b');
    await page.waitForTimeout(260);
    const focusActive = await page.evaluate(async () =>
    {
        const { buffs } = await import('/src/game/state/buffs.ts');
        return buffs.activePowerBuff?.kind ?? null;
    });
    expect(focusActive).toBe('focus_aura');
    await page.screenshot({ path: 'test-results/79-buff-inner-focus-release.png' });

    // 3. Grant SP to unlock a multi-branch DAG path down to Row-5 octagonal [B] Power Buffs (Solar Aegis & Crimson Berserk)
    await page.evaluate(async () =>
    {
        const { growth } = await import('/src/game/state/growth.ts');
        const { skills } = await import('/src/game/state/skills.ts');
        const { buffs } = await import('/src/game/state/buffs.ts');
        growth.gain(20000);
        for (const id of [
            'woodcraft_camp',
            'stone_builder',
            'copper_smelting',
            'explorer_gear',
            'warden_craft',
            'sword_mastery',
            'whirlwind_slash',
            'inner_focus',
            'iron_forging',
            'aegis_pulse',
            'armor_smith',
            'siege_architect',
            'iridium_edge',
        ] as const)
        {
            skills.unlock(id);
        }
        buffs.clear();
        skills.equipBuff('crimson_berserk');
    });

    await page.keyboard.press('k');
    await page.waitForFunction(() =>
        (window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('Skills'));
    // Navigate to Row-5 octagonal Crimson Berserker node so the right Detail Drawer shows ★ Active [B]
    await page.keyboard.press('ArrowRight');
    for (let i = 0; i < 4; i++) { await page.keyboard.press('ArrowDown'); }
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'test-results/80-skill-tree-tier3-buff-equip.png' });

    // Close Skill Tree and unleash [B] Crimson Berserk!
    await page.keyboard.press('k');
    await page.waitForFunction(() =>
        !(window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('Skills'));
    await page.waitForTimeout(150);

    await page.keyboard.press('b');
    await page.waitForTimeout(240);
    const berserkState = await page.evaluate(async () =>
    {
        const { buffs } = await import('/src/game/state/buffs.ts');
        const { stats } = await import('/src/game/state/stats.ts');
        return {
            kind: buffs.activePowerBuff?.kind ?? null,
            atkFactor: stats.attackFactor,
        };
    });
    expect(berserkState.kind).toBe('crimson_berserk');
    expect(berserkState.atkFactor).toBeGreaterThanOrEqual(1.39);
    await page.screenshot({ path: 'test-results/81-buff-crimson-berserk-aura.png' });

    expect(errors).toEqual([]);
});

test('player steampunk adventurer atlas & 7-state animations (idle, walk, swing, roll, cast, portrait)', async ({ page }) =>
{
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
    page.on('console', msg => { if (msg.type() === 'error') { errors.push(`console.error: ${msg.text()}`); } });

    await startFreshFarm(page);

    // 1. Verify Idle animation is running on the 24x28 hero atlas
    const idleCheck = await page.evaluate(() =>
    {
        const g = (window as unknown as {
            __game: { scene: { getScene: (k: string) => { player: { width: number; height: number; anims: { currentAnim?: { key: string } } } } } };
        }).__game;
        const p = g.scene.getScene('Game').player;
        return { w: p.width, h: p.height, anim: p.anims.currentAnim?.key ?? '' };
    });
    expect(idleCheck.w).toBe(24);
    expect(idleCheck.h).toBe(28);
    expect(idleCheck.anim).toBe('player-idle-down');
    await page.screenshot({ path: 'test-results/82-hero-idle-hud-portrait.png' });

    // 2. Diagonal Walk (S + D -> down_right) -> verify walk anim plays
    await page.keyboard.down('s');
    await page.keyboard.down('d');
    await page.waitForTimeout(220);
    const walkAnim = await page.evaluate(() =>
    {
        const g = (window as unknown as {
            __game: { scene: { getScene: (k: string) => { player: { anims: { currentAnim?: { key: string } } } } } };
        }).__game;
        return g.scene.getScene('Game').player.anims.currentAnim?.key ?? '';
    });
    expect(walkAnim).toBe('player-walk-down_right');
    await page.screenshot({ path: 'test-results/83-hero-walk-diagonal.png' });
    await page.keyboard.up('s');
    await page.keyboard.up('d');

    // 3. Somersault Dodge Roll (Space) -> verify dedicated roll animation plays
    await page.keyboard.down('d');
    await page.keyboard.press('Space');
    await page.waitForTimeout(140);
    const rollAnim = await page.evaluate(() =>
    {
        const g = (window as unknown as {
            __game: { scene: { getScene: (k: string) => { player: { anims: { currentAnim?: { key: string } } } } } };
        }).__game;
        return g.scene.getScene('Game').player.anims.currentAnim?.key ?? '';
    });
    expect(rollAnim).toBe('player-roll-right');
    await page.screenshot({ path: 'test-results/84-hero-dodge-roll.png' });
    await page.keyboard.up('d');
    await page.waitForTimeout(300);

    // 4. Equip Sword on open ground and inspect held weapon grip in right & up directions
    await page.evaluate(async () =>
    {
        const { hotbar } = await import('/src/game/state/hotbar.ts');
        hotbar.add('sword', 1);
        const idx = hotbar.slots.findIndex(s => s?.id === 'sword');
        if (idx >= 0) { hotbar.select(idx); }
        const g = (window as unknown as {
            __game: { scene: { getScene: (k: string) => { player: { setPosition: (x: number, y: number) => void; setFacing: (f: string) => void } } } };
        }).__game;
        const p = g.scene.getScene('Game').player;
        p.setPosition(15 * 16, 13 * 16);
        p.setFacing('right');
    });
    await page.waitForTimeout(150);
    await page.screenshot({ path: 'test-results/86-hero-held-sword-right.png' });

    await page.evaluate(async () =>
    {
        const { hotbar } = await import('/src/game/state/hotbar.ts');
        hotbar.add('bow', 1);
        const idx = hotbar.slots.findIndex(s => s?.id === 'bow');
        if (idx >= 0) { hotbar.select(idx); }
        const g = (window as unknown as {
            __game: { scene: { getScene: (k: string) => { player: { setFacing: (f: string) => void } } } };
        }).__game;
        g.scene.getScene('Game').player.setFacing('left');
    });
    await page.waitForTimeout(150);
    await page.screenshot({ path: 'test-results/87-hero-held-bow-left.png' });

    // 5. Inspect the redesigned limestone Mine Entrance in Forest
    await page.evaluate(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { scene: { restart: (d: object) => void } } } } }).__game;
        g.scene.getScene('Game').scene.restart({ map: 'forest', spawn: 'from_mine' });
    });
    await page.waitForFunction(() =>
    {
        const g = (window as unknown as { __game: { scene: { getScene: (k: string) => { mapName?: string } } } }).__game;
        return g.scene.getScene('Game')?.mapName === 'forest';
    });
    await page.waitForTimeout(350);
    await page.screenshot({ path: 'test-results/88-mine-entrance-forest.png' });

    // 6. Open [I] Backpack to inspect the upgraded hero portrait inside the farmer card
    await page.keyboard.press('i');
    await page.waitForFunction(() =>
        (window as unknown as { __game: { scene: { isActive: (k: string) => boolean } } }).__game.scene.isActive('Inventory'));
    await page.waitForTimeout(180);
    await page.screenshot({ path: 'test-results/85-hero-backpack-portrait.png' });

    expect(errors).toEqual([]);
});
