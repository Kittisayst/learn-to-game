// Persistent regrowing berry bushes and Mali's autonomous living Village Farm.
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { CROPS, isRipe } from '../src/game/items/crops.ts';
import { applyMaliChore, MALI_PLOT, pickMaliChore, seedMaliFarm, tendMaliFarmOvernight } from '../src/game/npcs/npcFarm.ts';
import { berries, BERRY_REGROW_DAYS, SUMMER_BERRY_REGROW_DAYS } from '../src/game/state/berries.ts';
import { clock } from '../src/game/state/clock.ts';
import { soil } from '../src/game/state/soil.ts';
import { newGame } from './helpers.ts';

describe('regrowing wild berry bushes', () =>
{
    beforeEach(newGame);

    test('picking a bush turns it bare and it regrows after 3 days (2 in summer)', () =>
    {
        assert.equal(berries.isRipe('farm', 10, 12, 1), true);
        assert.equal(berries.pick('farm', 10, 12, 1, 'spring'), true);
        // Bare immediately and cannot be picked again while regrowing
        assert.equal(berries.isRipe('farm', 10, 12, 1), false);
        assert.equal(berries.pick('farm', 10, 12, 1, 'spring'), false);
        assert.equal(berries.daysLeft('farm', 10, 12, 1), BERRY_REGROW_DAYS);
        assert.equal(berries.isRipe('farm', 10, 12, 1 + BERRY_REGROW_DAYS - 1), false);
        assert.equal(berries.isRipe('farm', 10, 12, 1 + BERRY_REGROW_DAYS), true);

        // In Summer, berries regrow faster (2 days)
        assert.equal(berries.pick('farm', 10, 12, 15, 'summer'), true);
        assert.equal(berries.daysLeft('farm', 10, 12, 15), SUMMER_BERRY_REGROW_DAYS);
        assert.equal(berries.isRipe('farm', 10, 12, 15 + SUMMER_BERRY_REGROW_DAYS), true);
    });
});

describe('Mali autonomous living Village Farm', () =>
{
    beforeEach(newGame);

    test('seeds mixed growth stages and prioritizes harvest -> plant -> water -> till', () =>
    {
        seedMaliFarm();
        const cells = soil.cells(MALI_PLOT.map);
        assert.ok(cells.length >= 20);
        assert.ok(cells.some(c => c.crop && isRipe(c.crop.id, c.crop.days)), 'should have ripe crops on Day 1');
        assert.ok(cells.some(c => c.crop && !isRipe(c.crop.id, c.crop.days)), 'should have growing sprouts');

        // Highest priority: harvest a ripe crop
        const first = pickMaliChore({ x: 20, y: 22 });
        assert.equal(first?.kind, 'harvest');
        const harvested = applyMaliChore(first!);
        assert.ok(harvested && harvested in CROPS);
        assert.equal(soil.at(MALI_PLOT.map, first!.x, first!.y)?.crop, null);
    });

    test('overnight care keeps Mali crops watered and growing across days', () =>
    {
        seedMaliFarm();
        const target = soil.cells(MALI_PLOT.map).find(c => c.crop && !isRipe(c.crop.id, c.crop.days))!;
        const beforeDays = target.crop!.days;

        tendMaliFarmOvernight(clock.day + 1);
        soil.newDay();

        const after = soil.at(MALI_PLOT.map, target.x, target.y)!;
        assert.ok(after.crop && after.crop.days === beforeDays + 1);
    });
});
