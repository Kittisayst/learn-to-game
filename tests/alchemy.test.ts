// Alchemy cauldron recipes, potion buffs, and daily biome foraging.
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { ALCHEMY, isPotion, POTIONS } from '../src/game/items/alchemy.ts';
import { getItem } from '../src/game/items/items.ts';
import { craft } from '../src/game/items/recipes.ts';
import { buffs, IRONBARK_DEFENSE, SWIFT_MULTIPLIER } from '../src/game/state/buffs.ts';
import { forage, FORAGE_BIOMES } from '../src/game/state/forage.ts';
import { hotbar } from '../src/game/state/hotbar.ts';
import { stats } from '../src/game/state/stats.ts';
import { newGame } from './helpers.ts';

describe('alchemy and potions', () =>
{
    beforeEach(() =>
    {
        newGame();
        buffs.clear();
    });

    test('every alchemy recipe uses real items and brews a valid potion', () =>
    {
        assert.ok(ALCHEMY.length >= 6);
        for (const recipe of ALCHEMY)
        {
            assert.ok(getItem(recipe.item), `missing potion item ${recipe.item}`);
            assert.ok(isPotion(recipe.item), `${recipe.item} not in POTIONS`);
            assert.ok(POTIONS[recipe.item]);
            for (const [id, count] of Object.entries(recipe.needs))
            {
                assert.ok(getItem(id), `missing ingredient ${id} in ${recipe.item}`);
                assert.ok(count > 0);
            }
        }
    });

    test('brewing a Health Potion consumes herbs and berries', () =>
    {
        const recipe = ALCHEMY.find(r => r.item === 'health_potion')!;
        hotbar.add('wild_herb', 2);
        hotbar.add('wild_berry', 2);
        const result = craft(recipe);
        assert.equal(result.ok, true);
        assert.equal(hotbar.count('health_potion'), 1);
        assert.equal(hotbar.count('wild_herb'), 0);
        assert.equal(hotbar.count('wild_berry'), 0);
    });

    test('timed buffs boost speed and defense and expire cleanly', () =>
    {
        const baseWalk = stats.walkFactor;
        const baseDmg = stats.damageFrom(30);

        buffs.apply('swift', 5000);
        buffs.apply('ironbark', 5000);
        assert.ok(Math.abs(stats.walkFactor - baseWalk * SWIFT_MULTIPLIER) < 1e-6);
        assert.equal(buffs.defenseBonus, IRONBARK_DEFENSE);
        assert.ok(stats.damageFrom(30) < baseDmg);

        buffs.tick(6000);
        assert.equal(buffs.list().length, 0);
        assert.equal(stats.walkFactor, baseWalk);
        assert.equal(stats.damageFrom(30), baseDmg);
    });
});

describe('daily biome foraging', () =>
{
    beforeEach(newGame);

    test('every biome table references real items and spawns deterministically per day', () =>
    {
        const candidates = Array.from({ length: 30 }, (_, i) => ({ x: 3 + (i % 6), y: 3 + Math.floor(i / 6) }));
        for (const [map, table] of Object.entries(FORAGE_BIOMES))
        {
            for (const entry of table.entries)
            {
                assert.ok(getItem(entry.item), `missing forage item ${entry.item} in ${map}`);
            }
            const a = forage.spotsFor(map, 1, false, candidates);
            const b = forage.spotsFor(map, 1, false, candidates);
            assert.deepEqual(a, b);
            assert.equal(a.length, table.count);
        }
    });

    test('picking a forage spot removes it for today only and rain spawns extra in forest', () =>
    {
        const candidates = Array.from({ length: 30 }, (_, i) => ({ x: 3 + (i % 6), y: 3 + Math.floor(i / 6) }));
        const dry = forage.spotsFor('forest', 2, false, candidates);
        const rainy = forage.spotsFor('forest', 2, true, candidates);
        assert.ok(rainy.length > dry.length);

        const first = dry[0];
        forage.pick('forest', 2, first.x, first.y);
        const after = forage.spotsFor('forest', 2, false, candidates);
        assert.equal(after.length, dry.length - 1);
        assert.ok(!after.some(s => s.x === first.x && s.y === first.y));
    });
});
