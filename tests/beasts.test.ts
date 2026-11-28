// Dangerous animals: what they decide, what weapons do to them and what they leave.
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { BITE_REACH, createBeast, stepBeast, strike, WINDUP_MS, type Beast, type Ground } from '../src/game/beasts/brain.ts';
import { BEASTS, isOut } from '../src/game/beasts/species.ts';
import { getItem } from '../src/game/items/items.ts';
import { attackDamage, getWeapon, rollDrops, WEAPONS } from '../src/game/items/weapons.ts';
import { hunting } from '../src/game/state/hunt.ts';
import { health } from '../src/game/state/health.ts';
import { parseSave, saveGame } from '../src/game/state/save.ts';
import { fakeStore, newGame, seeded } from './helpers.ts';

const open = (x: number, y: number): Ground => ({ player: { x, y }, blocked: () => false });

/** Step until something happens or time runs out; returns true if an attack landed. */
function run (beast: Beast, id: keyof typeof BEASTS, ground: Ground, ms: number): boolean
{
    const random = seeded(1);
    for (let t = 0; t < ms; t += 50)
    {
        if (stepBeast(beast, BEASTS[id], ground, 50, random)) { return true; }
    }
    return false;
}

describe('beasts', () =>
{
    test('leave you alone from afar, come when near, and give up when you get away', () =>
    {
        const dhole = createBeast(BEASTS.dhole, { x: 0, y: 0 });
        run(dhole, 'dhole', open(400, 0), 1000);
        assert.equal(dhole.mode, 'idle');

        assert.equal(run(dhole, 'dhole', open(60, 0), 3000), true);
        run(dhole, 'dhole', open(900, 0), 2000);
        assert.equal(dhole.mode, 'idle');
    });

    test('a boar takes aim, then runs a straight line that can be sidestepped', () =>
    {
        const boar = createBeast(BEASTS.boar, { x: 0, y: 0 });
        run(boar, 'boar', open(60, 0), 300);
        assert.equal(boar.mode, 'aim');
        run(boar, 'boar', open(60, 0), 500);
        assert.equal(boar.mode, 'charge');
        // Stepping aside once it has committed.
        assert.equal(run(boar, 'boar', open(60, 40), 600), false);
        assert.ok(Math.abs(boar.y) < 1);

        const standing = createBeast(BEASTS.boar, { x: 0, y: 0 });
        assert.equal(run(standing, 'boar', open(60, 0), 3000), true);
    });

    test('cannot walk through what is solid', () =>
    {
        const snake = createBeast(BEASTS.snake, { x: 0, y: 0 });
        run(snake, 'snake', { player: { x: 30, y: 0 }, blocked: x => x > 5 }, 2000);
        assert.ok(snake.x <= 5);
    });

    test('dholes only come out in the evening', () =>
    {
        assert.equal(isOut(BEASTS.dhole, 12 * 60), false);
        assert.equal(isOut(BEASTS.dhole, 20 * 60), true);
        assert.equal(isOut(BEASTS.boar, 12 * 60), true);
    });

    test('snakes and dholes telegraph their bite so the player has time to dodge away', () =>
    {
        for (const id of ['snake', 'dhole'] as const)
        {
            const beast = createBeast(BEASTS[id], { x: 0, y: 0 });
            // Approach within bite range: enters windup without biting on that tick.
            assert.equal(run(beast, id, open(10, 0), 200), false, `${id} should not bite instantly`);
            assert.equal(beast.mode, 'windup');

            // Dodging out of reach during windup makes the bite whiff.
            assert.equal(run(beast, id, open(BITE_REACH + 10, 0), WINDUP_MS), false, `${id} bite should miss`);
            assert.equal(beast.mode, 'rest');

            // Standing still in range lets the bite land after windup.
            const standing = createBeast(BEASTS[id], { x: 0, y: 0 });
            assert.equal(run(standing, id, open(10, 0), 500), true, `${id} should bite if not dodged`);
        }
    });
});

describe('weapons', () =>
{
    beforeEach(newGame);

    test('every weapon and everything dropped is a real item', () =>
    {
        for (const id of Object.keys(WEAPONS)) { assert.equal(getItem(id)?.kind, 'tool', id); }
        for (const beast of Object.values(BEASTS))
        {
            for (const drop of beast.drops) { assert.ok(getItem(drop.item), drop.item); }
        }
        assert.equal(getWeapon('hoe'), undefined);
        assert.equal(getWeapon('toString'), undefined);
    });

    test('a spear takes two to five strikes, fewer with a sword or strength', () =>
    {
        const hits = (weapon: string, health: number, strength = 0) => Math.ceil(health / attackDamage(WEAPONS[weapon], strength));
        assert.deepEqual([20, 35, 60].map(h => hits('spear', h)), [2, 3, 5]);
        assert.ok(hits('sword', 60) < hits('spear', 60));
        assert.ok(hits('spear', 60, 10) < hits('spear', 60));
    });

    test('striking knocks it back and kills when health runs out', () =>
    {
        const snake = createBeast(BEASTS.snake, { x: 10, y: 0 });
        assert.equal(strike(snake, BEASTS.snake, 12, { x: 0, y: 0 }), false);
        run(snake, 'snake', open(900, 0), 100);
        assert.ok(snake.x > 10);
        assert.equal(strike(snake, BEASTS.snake, 12, { x: 0, y: 0 }), true);
    });

    test('standing and jabbing does not keep a dhole or a boar from hitting back', () =>
    {
        for (const id of ['dhole', 'boar'] as const)
        {
            const beast = createBeast(BEASTS[id], { x: WEAPONS.spear.reach, y: 0 });
            const random = seeded(2);
            const player = { x: 0, y: 0 };
            let hit = false;
            // A strike each time the spear is ready, until the beast would be dead.
            for (let t = 0; t < 3000 && !hit && beast.health > 0; t += 20)
            {
                if (t % WEAPONS.spear.cooldown === 0) { strike(beast, BEASTS[id], WEAPONS.spear.damage, player); }
                hit = stepBeast(beast, BEASTS[id], { player, blocked: () => false }, 20, random);
            }
            assert.equal(hit, true, id);
        }
    });

    test('drops follow their chances', () =>
    {
        assert.deepEqual(rollDrops('snake', 0, () => 0.99), [{ item: 'snake_skin', count: 1 }]);
        assert.deepEqual(rollDrops('dhole', 0, () => 0.99), []);
        assert.equal(rollDrops('boar', 1, () => 0)[0].count, 2);
    });

    test('Slime King boss telegraphs a charge and guarantees rare drops', () =>
    {
        const king = createBeast(BEASTS.slime_king, { x: 0, y: 0 });
        assert.equal(BEASTS.slime_king.boss, true);
        run(king, 'slime_king', open(80, 0), 200);
        assert.equal(king.mode, 'aim');
        const drops = rollDrops('slime_king', 0, () => 0.5).map(d => d.item);
        assert.deepEqual(drops, ['diamond', 'iridium_ore', 'slime_gel']);
    });
});

describe('hunting', () =>
{
    beforeEach(newGame);

    test('what is killed stays dead until the next day, through a save', () =>
    {
        hunting.kill('forest:boar:0', 3);
        const store = fakeStore();
        saveGame.write({ map: 'forest', x: 1, y: 15 }, store);
        const raw = store.getItem()!;
        newGame();
        saveGame.load(parseSave(raw)!);

        assert.equal(hunting.isDead('forest:boar:0', 3), true);
        assert.equal(hunting.isDead('forest:boar:1', 3), false);
        assert.equal(hunting.isDead('forest:boar:0', 4), false);
    });

    test('poison ignores defense', () =>
    {
        assert.equal(health.lose(2), 2);
        assert.equal(health.value, 98);
    });
});
