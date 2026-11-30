// Money, crafting, shops, upgrades, energy and the collection book.
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { COLLECTIBLES, COLLECTION_REWARD } from '../src/game/items/collectibles.ts';
import { getItem } from '../src/game/items/items.ts';
import { craft, RECIPES } from '../src/game/items/recipes.ts';
import { isOpen, SHOPS } from '../src/game/items/shops.ts';
import { clock } from '../src/game/state/clock.ts';
import { collection } from '../src/game/state/collection.ts';
import { energy } from '../src/game/state/energy.ts';
import { hotbar } from '../src/game/state/hotbar.ts';
import { LEVELS, upgrades } from '../src/game/state/upgrades.ts';
import { wallet } from '../src/game/state/wallet.ts';
import { TILE_INDEX, TILES } from '../src/game/world/tiles.ts';
import { newGame } from './helpers.ts';

beforeEach(newGame);

describe('trading', () =>
{
    test('buying needs money and room', () =>
    {
        assert.equal(wallet.buy('net', 1).ok, true);
        assert.equal(wallet.money, 250);
        assert.equal(wallet.buy('sprinkler', 5).ok, false);
        assert.equal(wallet.money, 250);
    });

    test('selling pays at once, shipping overnight', () =>
    {
        hotbar.add('turnip', 3);
        wallet.sell('turnip', 1);
        assert.equal(wallet.money, 560);

        wallet.ship('turnip', 2);
        assert.equal(wallet.money, 560);
        clock.nextDay();
        assert.equal(wallet.money, 680);
    });

    test('everything a shop stocks has a price', () =>
    {
        for (const shop of Object.values(SHOPS))
        {
            for (const id of shop.stock) { assert.ok(getItem(id)?.buyPrice, id); }
        }
    });

    test('village shops open 08:00 to 20:00', () =>
    {
        assert.equal(isOpen(7 * 60 + 50), false);
        assert.equal(isOpen(8 * 60), true);
        assert.equal(isOpen(20 * 60), false);
    });
});

describe('crafting', () =>
{
    const recipe = (item: string) => RECIPES.find(r => r.item === item)!;

    test('uses up materials, and only when there are enough', () =>
    {
        assert.equal(craft(recipe('gate')).ok, false);
        hotbar.add('wood', 6);
        assert.equal(craft(recipe('gate')).ok, true);
        assert.equal(hotbar.count('gate'), 1);
        assert.equal(hotbar.count('wood'), 0);
    });

    test('one piece of wood makes two torches, which can be walked past', () =>
    {
        hotbar.add('wood', 1);
        hotbar.add('fiber', 2);
        assert.equal(craft(recipe('torch')).ok, true);
        assert.equal(hotbar.count('torch'), 2);
        assert.equal(getItem('torch')!.kind, 'placeable');
        assert.notEqual(TILES[TILE_INDEX[getItem('torch')!.tile!]].solid, true);
    });

    test('every fence and the gate can be made, placed and blocks', () =>
    {
        for (const id of ['fence', 'hard_fence', 'stone_fence', 'iron_fence', 'gate'])
        {
            const item = getItem(id)!;
            assert.ok(recipe(id), id);
            assert.equal(item.kind, 'placeable', id);
            assert.equal(TILES[TILE_INDEX[item.tile!]].solid, true, id);
        }
    });
});

describe('tool upgrades', () =>
{
    test('cost money and metal bars through Copper, Iron, and Gold', () =>
    {
        assert.equal(upgrades.buy('hoe').ok, false);
        assert.equal(wallet.money, 500);

        hotbar.add('copper_bar', 5);
        hotbar.add('iron_bar', 5);
        hotbar.add('gold_bar', 5);
        assert.equal(upgrades.buy('hoe').ok, true);
        assert.equal(wallet.money, 500 - LEVELS[0].money);
        assert.equal(hotbar.count('copper_bar'), 0);

        assert.equal(upgrades.buy('hoe').ok, false, 'no money');
        assert.equal(hotbar.count('iron_bar'), 5, 'and nothing taken');

        wallet.earn(LEVELS[1].money);
        assert.equal(upgrades.buy('hoe').ok, true);
        assert.equal(upgrades.level('hoe'), 2);
        assert.equal(hotbar.count('iron_bar'), 0);

        wallet.earn(LEVELS[2].money);
        assert.equal(upgrades.buy('hoe').ok, true);
        assert.equal(upgrades.level('hoe'), 3);
        assert.equal(upgrades.next('hoe'), null);
    });

    test('only tools improve', () =>
    {
        assert.equal(upgrades.buy('wood').ok, false);
    });
});

describe('energy', () =>
{
    test('tools cost their share and it never drops below zero', () =>
    {
        for (const tool of ['axe', 'hoe', 'fishing_rod', 'net']) { energy.spend(tool); }
        assert.equal(energy.value, 90);

        for (let i = 0; i < 60; i++) { energy.spend('axe'); }
        assert.equal(energy.value, 0);
        assert.equal(energy.exhausted, true);
    });

    test('food helps, up to full', () =>
    {
        energy.restore(0);
        assert.equal(energy.restoreBy(50), 50);
        assert.equal(energy.restoreBy(80), 50);
        assert.equal(energy.isFull, true);
    });

    test('a night in bed brings back half, passing out a quarter, and neither takes energy away', () =>
    {
        energy.restore(0);
        energy.wake(true);
        assert.equal(energy.value, 25);
        energy.wake(false);
        assert.equal(energy.value, 50);
        energy.restore(80);
        energy.wake(false);
        assert.equal(energy.value, 80);
    });

    test('food values', () =>
    {
        const food = { turnip: 15, tomato: 25, potato: 30, pumpkin: 50, egg: 20, large_egg: 35, carp: 20, perch: 30, catfish: 45 };
        for (const [id, amount] of Object.entries(food)) { assert.equal(getItem(id)?.energy, amount, id); }
        assert.equal(getItem('old_boot')?.energy, undefined);
    });
});

describe('collection book', () =>
{
    test('counts catches and remembers the first day', () =>
    {
        assert.match(collection.record('carp', 3)!, /^New/);
        assert.equal(collection.record('carp', 5), undefined);
        assert.deepEqual(collection.entry('carp'), { count: 2, firstDay: 3 });
        assert.equal(collection.record('old_boot', 5), undefined);
        assert.equal(collection.found, 1);
    });

    test('pays once when complete', () =>
    {
        const money = wallet.money;
        const news = COLLECTIBLES.map(c => collection.record(c.item, 6));
        assert.equal(collection.isComplete, true);
        assert.match(news.at(-1)!, /complete/);
        collection.record('carp', 7);
        assert.equal(wallet.money, money + COLLECTION_REWARD);
    });
});
