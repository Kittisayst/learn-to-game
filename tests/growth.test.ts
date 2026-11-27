// Experience, levels, stat points and what they are worth.
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { CROPS } from '../src/game/items/crops.ts';
import { RESOURCES } from '../src/game/items/resources.ts';
import { XP } from '../src/game/items/xp.ts';
import { energy } from '../src/game/state/energy.ts';
import { growth } from '../src/game/state/growth.ts';
import { levelFor, MAX_LEVEL, MAX_XP, progress, STAT_CAP, xpToNext } from '../src/game/state/progress.ts';
import { parseSave, saveGame } from '../src/game/state/save.ts';
import { stats } from '../src/game/state/stats.ts';
import { fakeStore, newGame } from './helpers.ts';

/** Enough experience, from nothing, to stand at a level. */
const xpFor = (level: number) => Array.from({ length: level - 1 }, (_, i) => xpToNext(i + 1)).reduce((a, b) => a + b, 0);

describe('experience and levels', () =>
{
    beforeEach(newGame);

    test('each level asks for more than the one before', () =>
    {
        assert.equal(xpToNext(1), 100);
        for (let level = 2; level < MAX_LEVEL; level++) { assert.ok(xpToNext(level) > xpToNext(level - 1)); }
        assert.equal(MAX_XP, xpFor(MAX_LEVEL));
    });

    test('levels follow the experience, and stop at the top', () =>
    {
        assert.deepEqual(levelFor(99), { level: 1, into: 99 });
        assert.deepEqual(levelFor(100), { level: 2, into: 0 });
        assert.equal(progress.gain(xpFor(5)), 4);
        assert.equal(progress.level, 5);
        progress.gain(10 * MAX_XP);
        assert.equal(progress.level, MAX_LEVEL);
        assert.equal(progress.xp, MAX_XP);
        assert.equal(progress.next, null);
    });

    test('everything that can be grown or gathered is worth something', () =>
    {
        for (const id of Object.keys(CROPS)) { assert.ok(XP.harvest[id] > 0, id); }
        for (const id of Object.keys(RESOURCES)) { assert.ok(XP.gather[id] > 0, id); }
    });
});

describe('stat points', () =>
{
    beforeEach(newGame);

    test('one per level after the first, up to the cap of a stat', () =>
    {
        assert.equal(progress.points, 0);
        assert.equal(growth.spend('luck'), false);

        growth.gain(xpFor(MAX_LEVEL));
        assert.equal(progress.points, MAX_LEVEL - 1);
        for (let i = 0; i < STAT_CAP; i++) { assert.equal(growth.spend('luck'), true); }
        assert.equal(growth.spend('luck'), false);
        assert.equal(progress.points, MAX_LEVEL - 1 - STAT_CAP);
        assert.ok(Math.abs(stats.luckChance - 0.3) < 1e-9);
    });

    test('a bigger energy limit is filled by as much as it grew', () =>
    {
        energy.restore(40);
        growth.gain(xpFor(2));
        assert.equal(energy.max, 102);
        assert.equal(energy.value, 42);

        growth.spend('endurance');
        assert.equal(energy.max, 108);
        assert.equal(energy.value, 48);
    });

    test('strength takes a swing off every five points, agility quickens', () =>
    {
        growth.gain(MAX_XP);
        for (let i = 0; i < 4; i++) { growth.spend('strength'); }
        assert.equal(stats.fewerSwings, 0);
        growth.spend('strength');
        assert.equal(stats.fewerSwings, 1);
        growth.spend('agility');
        assert.equal(stats.walkFactor, 1.02);
    });
});

describe('saving progress', () =>
{
    beforeEach(newGame);

    const written = () =>
    {
        const store = fakeStore();
        saveGame.write({ map: 'farm', x: 1, y: 1 }, store);
        return JSON.parse(store.getItem()!);
    };

    test('keeps experience, points and energy above the starting limit', () =>
    {
        growth.gain(xpFor(4));
        growth.spend('endurance');
        const data = written();
        newGame();
        saveGame.load(parseSave(JSON.stringify(data))!);

        assert.equal(progress.level, 4);
        assert.equal(progress.stat('endurance'), 1);
        assert.equal(progress.points, 2);
        assert.equal(energy.value, 112);
    });

    test('points never earned are handed back', () =>
    {
        const data = written();
        data.progress = { xp: 100, spent: { luck: 10, vitality: 3 } };
        assert.deepEqual(parseSave(JSON.stringify(data))!.progress, { xp: 100, spent: {} });
    });
});
