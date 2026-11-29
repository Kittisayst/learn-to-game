// Campfires and cooking: dishes are worth making, and a fire lasts as long as its wood.
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { ALCHEMY } from '../src/game/items/alchemy.ts';
import { CHEESE_RECIPES } from '../src/game/items/artisan.ts';
import { COOKING } from '../src/game/items/cooking.ts';
import { getItem, ITEMS, type ItemDef } from '../src/game/items/items.ts';
import { craft } from '../src/game/items/recipes.ts';
import { BURN_MINUTES, canStoke, gameTime, isBurning, stoked } from '../src/game/state/fire.ts';
import { hotbar } from '../src/game/state/hotbar.ts';
import { placed } from '../src/game/state/placed.ts';
import { parseSave, saveGame } from '../src/game/state/save.ts';
import { TILE_INDEX, TILES } from '../src/game/world/tiles.ts';
import { fakeStore, newGame } from './helpers.ts';

const total = (needs: Record<string, number>, of: (item: ItemDef) => number) =>
    Object.entries(needs).reduce((sum, [id, count]) => sum + of(getItem(id)!) * count, 0);

describe('cooking', () =>
{
    beforeEach(newGame);

    test('every dish beats its ingredients, eaten or sold raw', () =>
    {
        for (const recipe of COOKING)
        {
            const dish = getItem(recipe.item)!;
            assert.ok(dish.energy! > total(recipe.needs, i => i.energy ?? 0), `${recipe.item} energy`);
            assert.ok(dish.sellPrice! > total(recipe.needs, i => i.sellPrice ?? 0), `${recipe.item} price`);
        }
    });

    test('everything edible raw goes into some dish', () =>
    {
        const dishes = new Set([...COOKING, ...CHEESE_RECIPES].map(r => r.item));
        const used = new Set([...COOKING, ...ALCHEMY, ...CHEESE_RECIPES].flatMap(r => Object.keys(r.needs)));
        for (const item of Object.values(ITEMS) as ItemDef[])
        {
            // honey is eaten as it comes
            if (item.energy && !dishes.has(item.id) && item.id !== 'honey') { assert.ok(used.has(item.id), item.id); }
        }
    });

    test('cooking turns ingredients into the dish', () =>
    {
        const omelette = COOKING.find(r => r.item === 'tomato_omelette')!;
        hotbar.add('egg', 1);
        assert.equal(craft(omelette).ok, false);
        hotbar.add('tomato', 1);
        assert.equal(craft(omelette).ok, true);
        assert.equal(hotbar.count('tomato_omelette'), 1);
        assert.equal(hotbar.count('egg'), 0);
    });
});

describe('campfires', () =>
{
    beforeEach(newGame);

    test('one log burns twelve hours, through the night', () =>
    {
        const evening = gameTime(1, 20 * 60);
        const until = stoked(undefined, evening);
        assert.equal(isBurning(undefined, evening), false);
        assert.equal(isBurning(until, gameTime(2, 6 * 60)), true);
        assert.equal(isBurning(until, gameTime(2, 8 * 60)), false);
    });

    test('holds two logs at most', () =>
    {
        const now = gameTime(1, 8 * 60);
        const one = stoked(undefined, now);
        assert.equal(canStoke(one, now), true);
        const two = stoked(one, now);
        assert.equal(two - now, 2 * BURN_MINUTES);
        assert.equal(canStoke(two, now), false);
    });

    test('is solid, and a save remembers how long it has left', () =>
    {
        assert.equal(TILES[TILE_INDEX[ITEMS.campfire.tile]].solid, true);

        placed.add('farm', 3, 3, 'campfire');
        placed.fuel('farm', 3, 3, 999);
        const store = fakeStore();
        saveGame.write({ map: 'farm', x: 1, y: 1 }, store);
        const raw = store.getItem()!;
        newGame();
        saveGame.load(parseSave(raw)!);
        assert.equal(placed.at('farm', 3, 3)?.fuelUntil, 999);
    });
});
