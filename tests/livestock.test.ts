import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { CHEESE_RECIPES, LOOM_RECIPES } from '../src/game/items/artisan.ts';
import { craft } from '../src/game/items/recipes.ts';
import { NPC_SHOP, SHOPS } from '../src/game/items/shops.ts';
import { hotbar } from '../src/game/state/hotbar.ts';
import { livestock, MAX_BARN_ANIMALS, MAX_HAY } from '../src/game/state/livestock.ts';
import { social } from '../src/game/state/social.ts';
import { wallet } from '../src/game/state/wallet.ts';

describe('Barn livestock (Cows & Sheep) & Artisan machines (Cheese Press & Loom)', () =>
{
    beforeEach(() =>
    {
        social.reset();
        livestock.reset();
        hotbar.reset();
        wallet.reset();
    });

    it('buys cows and sheep up to MAX_BARN_ANIMALS and sends them to the Farm Barn', () =>
    {
        wallet.earn(5000);
        assert.equal(wallet.buy('cow', 1).ok, true);
        assert.equal(wallet.buy('sheep', 1).ok, true);
        assert.equal(wallet.buy('cow', 1).ok, true);
        assert.equal(wallet.buy('sheep', 1).ok, true);
        assert.equal(livestock.animals.length, MAX_BARN_ANIMALS);

        // 5th animal refused because barn is full
        const full = wallet.buy('cow', 1);
        assert.equal(full.ok, false);
        assert.match(full.message, /barn is full/i);
    });

    it('produces milk daily for fed cows and wool every 2 fed days for sheep', () =>
    {
        livestock.add('cow');
        livestock.add('sheep');
        const [cow, sheep] = livestock.animals;

        // Newly arrived animals start ready to milk/shear
        assert.equal(livestock.harvest(cow.id), 'milk');
        assert.equal(livestock.harvest(sheep.id), 'wool');
        assert.equal(livestock.harvest(cow.id), null);

        // Feed 4 hay -> after 1 night, cow is ready again, sheep needs 1 more fed day
        assert.equal(livestock.addHay(4), 4);
        livestock.newDay();
        assert.equal(livestock.hay, 2);
        assert.equal(livestock.animals[0].ready, true);
        assert.equal(livestock.animals[1].ready, false);

        // After 2nd fed night, sheep wool has regrown!
        livestock.newDay();
        assert.equal(livestock.hay, 0);
        assert.equal(livestock.animals[1].ready, true);
        assert.equal(livestock.harvest(sheep.id), 'wool');

        // Petting counts once per day and raises affection
        assert.equal(livestock.pet(cow.id, 1), true);
        assert.equal(livestock.pet(cow.id, 1), false);
        assert.equal(livestock.animals[0].affection, 1);

        // Hay cap respected
        assert.equal(livestock.addHay(99), MAX_HAY);
    });

    it('processes milk into cheese in Cheese Press and wool into cloth on Spinning Loom', () =>
    {
        hotbar.add('milk', 1);
        hotbar.add('wool', 1);

        assert.equal(craft(CHEESE_RECIPES[0]).ok, true);
        assert.equal(hotbar.count('milk'), 0);
        assert.equal(hotbar.count('cheese'), 1);

        assert.equal(craft(LOOM_RECIPES[0]).ok, true);
        assert.equal(hotbar.count('wool'), 0);
        assert.equal(hotbar.count('cloth'), 1);

        // Uncle Kham runs the Ranch Shop
        assert.equal(NPC_SHOP.kham, 'ranch');
        assert.ok(SHOPS.ranch.stock.includes('cow'));
        assert.ok(SHOPS.ranch.stock.includes('sheep'));
        assert.ok(SHOPS.ranch.stock.includes('cheese_press'));
        assert.ok(SHOPS.ranch.stock.includes('loom'));
    });
});
