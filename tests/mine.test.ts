// Mine ore nodes and furnace smelting rules.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { getItem } from '../src/game/items/items.ts';
import { craft, RECIPES } from '../src/game/items/recipes.ts';
import { RESOURCES } from '../src/game/items/resources.ts';
import { SMELTING } from '../src/game/items/smelting.ts';
import { XP } from '../src/game/items/xp.ts';
import { hotbar } from '../src/game/state/hotbar.ts';
import { placed } from '../src/game/state/placed.ts';
import { soil } from '../src/game/state/soil.ts';
import { resolveAction, type FarmTile } from '../src/game/systems/Farming.ts';

const MINE_NODES = [
    'copper_node', 'iron_node', 'gold_node', 'iridium_node',
    'coal_node', 'geode_node', 'quartz_node', 'gem_node', 'diamond_node',
] as const;

const emptyTile: FarmTile = {
    ground: 'cave_floor', objects: null, tillable: false, soil: null, crop: null,
    placed: null, canPlace: true, ownBed: false, npc: null, resource: null,
    hen: false, coop: false, service: null, water: false,
};

describe('mine nodes and furnace smelting', () =>
{
    test('every mine node uses pickaxe, drops a valid item, and awards gather XP', () =>
    {
        for (const id of MINE_NODES)
        {
            const def = RESOURCES[id];
            assert.ok(def, `missing resource ${id}`);
            assert.equal(def.tool, 'pickaxe', id);
            assert.ok(getItem(def.drop), `missing drop item ${def.drop}`);
            assert.ok((XP.gather[id] ?? 0) > 0, `missing XP for ${id}`);
        }
    });

    test('furnace can be crafted and smelts ores + coal into bars', () =>
    {
        const furnaceRecipe = RECIPES.find(r => r.item === 'furnace');
        assert.ok(furnaceRecipe);

        hotbar.reset();
        hotbar.add('stone', 20);
        hotbar.add('copper_ore', 10);
        hotbar.add('coal', 2);

        assert.equal(craft(furnaceRecipe).ok, true);
        assert.equal(hotbar.count('furnace'), 1);

        const copperBar = SMELTING.find(r => r.item === 'copper_bar')!;
        assert.equal(craft(copperBar).ok, true);
        assert.equal(hotbar.count('copper_bar'), 1);
        assert.equal(hotbar.count('copper_ore'), 0);
        assert.equal(hotbar.count('coal'), 1);
    });

    test('interacting with a placed or map-placed furnace opens smelting', () =>
    {
        assert.equal(
            resolveAction(undefined, { ...emptyTile, objects: 'furnace' }).effect,
            'furnace'
        );
        assert.equal(
            resolveAction(undefined, { ...emptyTile, objects: 'furnace', placed: { item: 'furnace', name: 'Furnace', empty: true } }).effect,
            'furnace'
        );
    });

    test('quality sprinkler waters all 8 surrounding tilled tiles each morning', () =>
    {
        soil.reset();
        placed.reset();
        for (let dy = -1; dy <= 1; dy++)
        {
            for (let dx = -1; dx <= 1; dx++)
            {
                if (dx !== 0 || dy !== 0) { soil.till('farm', 10 + dx, 10 + dy); }
            }
        }
        placed.add('farm', 10, 10, 'quality_sprinkler');
        placed.water();

        for (let dy = -1; dy <= 1; dy++)
        {
            for (let dx = -1; dx <= 1; dx++)
            {
                if (dx === 0 && dy === 0) { continue; }
                assert.equal(soil.at('farm', 10 + dx, 10 + dy)?.state, 'watered', `(${dx},${dy})`);
            }
        }
    });
});
