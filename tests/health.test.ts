// Health, fainting and beehives.
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { BEE_STING, HIVE_DAYS, HIVE_RETURN_DAYS } from '../src/game/items/hazards.ts';
import { ITEMS } from '../src/game/items/items.ts';
import { debugStore } from '../src/game/debug/debugStore.ts';
import { energy } from '../src/game/state/energy.ts';
import { growth } from '../src/game/state/growth.ts';
import { faintFine, health } from '../src/game/state/health.ts';
import { hives } from '../src/game/state/hives.ts';
import { placed } from '../src/game/state/placed.ts';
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

    test('god mode prevents losing health and energy', () =>
    {
        debugStore.setState({ godMode: true });
        try
        {
            assert.equal(health.damage(50), 0);
            assert.equal(health.lose(25), 0);
            assert.equal(health.value, 100);

            energy.spend('axe');
            energy.spend('pickaxe');
            assert.equal(energy.value, 100);
        }
        finally
        {
            debugStore.setState({ godMode: false });
        }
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

    test('give honey to a torch or through smoke, and stings otherwise', () =>
    {
        const torch: ActingItem = ITEMS.torch;
        const resource = { name: 'Tree', tool: 'axe', toolName: 'Axe' };
        const ripe = tile({ objects: 'tree_trunk', hive: { ripe: true, smoked: false }, resource });
        assert.equal(resolveAction(torch, ripe).effect, 'honey');
        assert.equal(resolveAction(undefined, ripe).effect, 'sting');
        assert.equal(resolveAction(undefined, tile({ ...ripe, hive: { ripe: true, smoked: true } })).effect, 'honey');

        const empty = tile({ ...ripe, hive: { ripe: false, smoked: false } });
        assert.equal(resolveAction(torch, empty).effect, null);
    });

    test('trees with hives can be felled, and a carried hive hung on a bare tree', () =>
    {
        const resource = { name: 'Tree', tool: 'axe', toolName: 'Axe' };
        const withHive = tile({ objects: 'tree_trunk', hive: { ripe: true, smoked: false }, resource });
        assert.equal(resolveAction(ITEMS.axe, withHive).effect, 'gather');
        assert.equal(resolveAction(ITEMS.beehive, withHive).effect, null);
        assert.equal(resolveAction(ITEMS.beehive, tile({ objects: 'tree_trunk', hangable: true, resource })).effect, 'hang');
        assert.equal(resolveAction(ITEMS.beehive, tile()).effect, null);
    });

    test('a carried-off natural hive is built again later; a hung one fills after a few days', () =>
    {
        assert.equal(hives.isThere('farm', 1, 1, true, 1), true);
        assert.equal(hives.isThere('farm', 2, 2, false, 1), false);

        hives.fell('farm', 1, 1, true, 3);
        assert.equal(hives.isThere('farm', 1, 1, true, 3 + HIVE_RETURN_DAYS - 1), false);
        assert.equal(hives.isThere('farm', 1, 1, true, 3 + HIVE_RETURN_DAYS), true);

        hives.hang('farm', 2, 2, 5);
        assert.equal(hives.isThere('farm', 2, 2, false, 5), true);
        assert.deepEqual(hives.hungOn('farm'), [{ x: 2, y: 2 }]);
        assert.equal(hives.isRipe('farm', 2, 2, 5), false);
        assert.equal(hives.isRipe('farm', 2, 2, 5 + HIVE_DAYS), true);
        hives.fell('farm', 2, 2, false, 9);
        assert.equal(hives.isThere('farm', 2, 2, false, 9), false);
    });

    test('smoke from a torch or a burning campfire nearby calms them', () =>
    {
        assert.equal(hives.isSmoked('farm', 5, 5), false);
        placed.add('farm', 8, 5, 'torch');
        assert.equal(hives.isSmoked('farm', 5, 5), false);
        placed.add('farm', 7, 7, 'torch');
        assert.equal(hives.isSmoked('farm', 5, 5), true);

        placed.add('farm', 20, 20, 'campfire');
        assert.equal(hives.isSmoked('farm', 21, 20), false); // not lit
        placed.fuel('farm', 20, 20, 999999);
        assert.equal(hives.isSmoked('farm', 21, 20), true);
    });

    test('where they went is saved', () =>
    {
        hives.fell('farm', 10, 10, true, 2);
        hives.hang('forest', 3, 4, 2);
        const store = fakeStore();
        saveGame.write({ map: 'farm', x: 1, y: 1 }, store);
        const raw = store.getItem()!;
        newGame();
        saveGame.load(parseSave(raw)!);
        assert.equal(hives.isThere('farm', 10, 10, true, 3), false);
        assert.equal(hives.isThere('forest', 3, 4, false, 3), true);
    });
});
