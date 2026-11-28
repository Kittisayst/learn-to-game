import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ITEMS } from '../src/game/items/items.ts';
import { canAfford, countMaterial, craft, nearbyChests, RECIPES } from '../src/game/items/recipes.ts';
import { hotbar } from '../src/game/state/hotbar.ts';
import { placed } from '../src/game/state/placed.ts';
import { storage } from '../src/game/state/storage.ts';
import { resolveAction } from '../src/game/systems/Farming.ts';
import { newGame, tile } from './helpers.ts';

describe('workbench', () =>
{
    it('can be crafted and interacted with or picked up with an axe', () =>
    {
        newGame();
        const recipe = RECIPES.find(r => r.item === 'workbench')!;
        assert.ok(recipe);

        hotbar.add('wood', 15);
        hotbar.add('stone', 5);
        assert.equal(craft(recipe).ok, true);
        assert.equal(hotbar.count('workbench'), 1);

        const benchTile = tile({ placed: { item: 'workbench', name: 'Workbench', empty: true } });
        assert.equal(resolveAction(undefined, benchTile).effect, 'workbench');
        assert.equal(resolveAction(ITEMS.hoe, benchTile).effect, 'workbench');
        assert.equal(resolveAction(ITEMS.axe, benchTile).effect, 'pickup');
        assert.equal(resolveAction(ITEMS.pickaxe, benchTile).effect, 'pickup');
    });

    it('links placed chests and storage boxes on all 8 surrounding tiles, ignoring distant ones', () =>
    {
        newGame();
        placed.add('farm', 10, 10, 'workbench');
        placed.add('farm', 9, 11, 'chest'); // SW (diagonal)
        placed.add('farm', 11, 10, 'chest'); // E
        placed.add('farm', 13, 10, 'chest'); // too far
        storage.at('farm', 10, 9)[0] = { id: 'stone', count: 6 }; // N storage box

        placed.at('farm', 9, 11)!.contents![0] = { id: 'wood', count: 4 };
        placed.at('farm', 11, 10)!.contents![0] = { id: 'wood', count: 3 };
        placed.at('farm', 13, 10)!.contents![0] = { id: 'wood', count: 50 };

        const linked = nearbyChests('farm', 10, 10);
        assert.equal(linked.length, 3);
        assert.equal(countMaterial('wood', linked), 7);
        assert.equal(countMaterial('stone', linked), 6);
    });

    it('crafts using materials split across backpack and nearby chests, taking from backpack first', () =>
    {
        newGame();
        placed.add('farm', 10, 10, 'workbench');
        placed.add('farm', 9, 10, 'chest');
        placed.add('farm', 11, 10, 'chest');

        // Campfire needs 6 wood, 4 stone. Put 2 wood in bag, 3 in W chest, 5 in E chest, 4 stone in E chest.
        hotbar.add('wood', 2);
        placed.at('farm', 9, 10)!.contents![0] = { id: 'wood', count: 3 };
        placed.at('farm', 11, 10)!.contents![0] = { id: 'wood', count: 5 };
        placed.at('farm', 11, 10)!.contents![1] = { id: 'stone', count: 4 };

        const campfire = RECIPES.find(r => r.item === 'campfire')!;
        const linked = nearbyChests('farm', 10, 10);

        assert.equal(canAfford(campfire), false);
        assert.equal(canAfford(campfire, linked), true);

        const res = craft(campfire, linked);
        assert.equal(res.ok, true);
        assert.equal(hotbar.count('campfire'), 1);
        assert.equal(hotbar.count('wood'), 0);
        assert.equal(placed.at('farm', 9, 10)!.contents![0], null); // 3 wood used
        assert.deepEqual(placed.at('farm', 11, 10)!.contents![0], { id: 'wood', count: 4 }); // 1 wood used
        assert.equal(placed.at('farm', 11, 10)!.contents![1], null); // 4 stone used
    });

    it('restores nearby chests if the backpack is full when crafting', () =>
    {
        newGame();
        placed.add('farm', 10, 10, 'workbench');
        placed.add('farm', 9, 10, 'chest');
        placed.at('farm', 9, 10)!.contents![0] = { id: 'wood', count: 10 };

        // Fill every remaining inventory slot with non-stacking tools.
        while (hotbar.add('net')) {}

        const chestRecipe = RECIPES.find(r => r.item === 'chest')!;
        const linked = nearbyChests('farm', 10, 10);
        const res = craft(chestRecipe, linked);

        assert.equal(res.ok, false);
        assert.deepEqual(placed.at('farm', 9, 10)!.contents![0], { id: 'wood', count: 10 });
    });
});
