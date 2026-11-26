import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { animals, MAX_FEED, MAX_HENS } from '../src/game/state/animals.ts';
import { hotbar } from '../src/game/state/hotbar.ts';
import { wallet } from '../src/game/state/wallet.ts';
import { newGame, seeded } from './helpers.ts';

const buyHens = (count: number) =>
{
    wallet.earn(count * 400);
    for (let i = 0; i < count; i++) { assert.equal(wallet.buy('hen', 1).ok, true); }
};

describe('hens', () =>
{
    beforeEach(newGame);

    test('are bought one at a time and never carried', () =>
    {
        buyHens(1);
        assert.equal(animals.hens.length, 1);
        assert.equal(hotbar.count('hen'), 0);
        assert.equal(wallet.buy('hen', 5).ok, false);
    });

    test('a full coop takes no money', () =>
    {
        buyHens(MAX_HENS);
        wallet.earn(1000);
        const money = wallet.money;
        assert.equal(wallet.buy('hen', 1).ok, false);
        assert.equal(wallet.money, money);
    });

    test('each fed hen eats one feed and lays one egg', () =>
    {
        buyHens(3);
        animals.newDay(seeded(1));
        assert.equal(animals.eggCount, 0, 'unfed hens lay nothing');

        assert.equal(animals.addFeed(999), MAX_FEED);
        animals.newDay(seeded(1));
        assert.equal(animals.eggCount, 3);
        assert.equal(animals.feed, MAX_FEED - 3);
    });

    test('petting counts once a day', () =>
    {
        buyHens(1);
        assert.equal(animals.pet(1, 3), true);
        assert.equal(animals.pet(1, 3), false);
        assert.equal(animals.pet(1, 4), true);
        assert.equal(animals.hens[0].affection, 2);
    });

    test('eggs are taken by kind', () =>
    {
        buyHens(2);
        animals.addFeed(2);
        animals.newDay(() => 0.99);
        assert.equal(animals.takeEggs('egg'), 2);
        assert.equal(animals.eggCount, 0);
    });
});
