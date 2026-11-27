// Health, fainting and beehives.
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { BEE_STING, HIVE_DAYS } from '../src/game/items/hazards.ts';
import { ITEMS } from '../src/game/items/items.ts';
import { growth } from '../src/game/state/growth.ts';
import { faintFine, health } from '../src/game/state/health.ts';
import { hives } from '../src/game/state/hives.ts';
import { MAX_XP } from '../src/game/state/progress.ts';
import { parseSave, saveGame } from '../src/game/state/save.ts';
import { stats } from '../src/game/state/stats.ts';
import { resolveAction, type ActingItem } from '../src/game/systems/Farming.ts';
import { fakeStore, newGame, tile } from './helpers.ts';

describe('health', () =>
{
    beforeEach(newGame);

    test('blows take it, food gives it back, never past the limit', () =>
    {
        assert.equal(health.value, 100);
        assert.equal(health.damage(BEE_STING), 10);
        assert.equal(health.heal(4), 4);
        assert.equal(health.heal(50), 6);
        assert.equal(health.isFull, true);
        health.damage(1000);
        assert.equal(health.value, 0);
        assert.equal(health.fainted, true);
    });

    test('vitality raises the limit and fills the new room; defense softens blows', () =>
    {
        growth.gain(MAX_XP);
        health.restore(50);
        const before = health.max;
        growth.spend('vitality');
        assert.equal(health.max, before + 10);
        assert.equal(health.value, 60);

        for (let i = 0; i < 10; i++) { growth.spend('defense'); }
        assert.equal(stats.damageFrom(10), 6);
        assert.equal(stats.damageFrom(1), 1);
    });

    test('how a day begins', () =>
    {
        health.restore(20);
        health.wake('late');
        assert.equal(health.value, 50);
        health.restore(80);
        health.wake('late');
        assert.equal(health.value, 80);
        health.wake('faint');
        assert.equal(health.value, 50);
        health.wake('bed');
        assert.equal(health.value, 100);
    });

    test('fainting costs a tenth of the money, 500 at most', () =>
    {
        assert.equal(faintFine(0), 0);
        assert.equal(faintFine(509), 50);
        assert.equal(faintFine(90000), 500);
    });

    test('a save keeps health and robbed hives', () =>
    {
        health.restore(37);
        hives.take('farm', 10, 10, 4);
        const store = fakeStore();
        saveGame.write({ map: 'farm', x: 1, y: 1 }, store);
        const raw = store.getItem()!;
        newGame();
        saveGame.load(parseSave(raw)!);
        assert.equal(health.value, 37);
        assert.equal(hives.isRipe('farm', 10, 10, 4), false);
    });
});

describe('beehives', () =>
{
    beforeEach(newGame);

    test('fill again after a few days', () =>
    {
        assert.equal(hives.isRipe('farm', 1, 1, 1), true);
        hives.take('farm', 1, 1, 2);
        assert.equal(hives.isRipe('farm', 1, 1, 2 + HIVE_DAYS - 1), false);
        assert.equal(hives.isRipe('farm', 1, 1, 2 + HIVE_DAYS), true);
    });

    test('give honey to a torch and stings to anything else', () =>
    {
        const torch: ActingItem = ITEMS.torch;
        const ripe = tile({ objects: 'tree_trunk', hive: { ripe: true }, resource: { name: 'Tree', tool: 'axe', toolName: 'Axe' } });
        assert.equal(resolveAction(torch, ripe).effect, 'honey');
        assert.equal(resolveAction(undefined, ripe).effect, 'sting');
        assert.equal(resolveAction(ITEMS.axe, ripe).effect, 'sting');

        const empty = tile({ ...ripe, hive: { ripe: false } });
        assert.equal(resolveAction(ITEMS.axe, empty).effect, null);
        assert.equal(resolveAction(torch, empty).effect, null);
    });
});
