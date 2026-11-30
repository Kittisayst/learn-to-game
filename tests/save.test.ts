// Saves must survive: round trips, every older version, and junk typed into the browser's storage.
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { animals } from '../src/game/state/animals.ts';
import { collection } from '../src/game/state/collection.ts';
import { energy } from '../src/game/state/energy.ts';
import { gates } from '../src/game/state/gates.ts';
import { hotbar } from '../src/game/state/hotbar.ts';
import { placed } from '../src/game/state/placed.ts';
import { parseSave, saveGame } from '../src/game/state/save.ts';
import { soil } from '../src/game/state/soil.ts';
import { upgrades } from '../src/game/state/upgrades.ts';
import { wallet } from '../src/game/state/wallet.ts';
import { weather } from '../src/game/state/weather.ts';
import { fakeStore, newGame } from './helpers.ts';

/** The version in which each field first appeared. */
const SINCE: Record<string, number> = {
    money: 2, bin: 2, nature: 3, social: 4, placed: 5, storage: 6, animals: 7, upgrades: 8, collection: 9,
    energy: 10, gates: 11, weather: 12, progress: 14, health: 15, hives: 15, hunt: 16, hiveMoves: 17,
    learning: 18,
};

/** A save of the game as it stands, as plain JSON. */
function written (): Record<string, any>
{
    const store = fakeStore();
    saveGame.write({ map: 'farm', x: 3, y: 4 }, store);
    return JSON.parse(store.getItem()!);
}

describe('saving', () =>
{
    beforeEach(newGame);

    test('a round trip keeps what was done', () =>
    {
        wallet.earn(1000);
        soil.till('farm', 1, 2);
        placed.add('farm', 3, 3, 'chest');
        animals.addHen();
        upgrades.restore({ hoe: 2 });
        collection.record('carp', 2);
        energy.restore(37);
        gates.set('farm', 10, 16, true);
        weather.restore({ today: 'rain', tomorrow: 'sunny' });
        const saved = written();
        newGame();

        const data = parseSave(JSON.stringify(saved));
        assert.ok(data);
        saveGame.load(data);

        assert.equal(wallet.money, 1500);
        assert.equal(soil.at('farm', 1, 2)?.state, 'tilled');
        assert.equal(placed.at('farm', 3, 3)?.item, 'chest');
        assert.equal(animals.hens.length, 1);
        assert.equal(upgrades.level('hoe'), 2);
        assert.equal(collection.entry('carp')?.count, 1);
        assert.equal(energy.value, 37);
        assert.equal(gates.isShut('farm', 10, 16), true);
        assert.equal(weather.isRaining, true);
        assert.deepEqual(data.player, { map: 'farm', x: 3, y: 4 });
    });

    test('a new game starts with a rod', () =>
    {
        assert.equal(hotbar.count('fishing_rod'), 1);
    });

    test('every older version still loads', () =>
    {
        const current = written();
        for (let version = 1; version < current.version; version++)
        {
            const old = { ...current, version };
            for (const [field, since] of Object.entries(SINCE))
            {
                if (since > version) { delete old[field]; }
            }
            assert.ok(parseSave(JSON.stringify(old)), `version ${version}`);
        }
    });

    test('every new field is listed above with its version', () =>
    {
        const original = ['version', 'day', 'minutes', 'selected', 'slots', 'farms', 'player'];
        for (const field of Object.keys(written()))
        {
            assert.ok(original.includes(field) || field in SINCE, `add "${field}" to SINCE and migrate it`);
        }
    });

    test('a save from before fishing gets a rod', () =>
    {
        const old = written();
        old.version = 6;
        delete old.animals;
        old.slots = old.slots.map((slot: any) => (slot?.id === 'fishing_rod' ? null : slot));

        const rods = parseSave(JSON.stringify(old))?.slots.filter(slot => slot?.id === 'fishing_rod');
        assert.equal(rods?.length, 1);
    });

    test('junk is dropped, not trusted', () =>
    {
        const junk = written();
        junk.slots[0] = { id: 'toString', count: 1 };
        junk.animals = { hens: [{ id: 1, affection: 99, pettedDay: 0 }, null], feed: -3, eggs: { egg: 'x' } };
        junk.upgrades = { hoe: 9, axe: 1, wood: 1 };
        junk.collection = { entries: { carp: { count: -1, firstDay: 1 }, perch: { count: 2, firstDay: 4 } }, rewarded: 'yes' };
        junk.energy = -5;
        junk.gates = ['farm:1,2', 5, 'nonsense'];
        junk.weather = { today: 'hail', tomorrow: 'rain' };

        const data = parseSave(JSON.stringify(junk));
        assert.ok(data);
        assert.equal(data.slots[0], null);
        assert.deepEqual(data.animals, { hens: [], feed: 0, eggs: { egg: 0, large_egg: 0 } });
        assert.deepEqual(data.upgrades, { axe: 1 });
        assert.deepEqual(Object.keys(data.collection.entries), ['perch']);
        assert.equal(data.collection.rewarded, false);
        assert.equal(data.energy, 100);
        assert.deepEqual(data.gates, ['farm:1,2']);
        assert.deepEqual(data.weather, { today: 'sunny', tomorrow: 'rain' });
    });

    test('a broken save is refused', () =>
    {
        assert.equal(parseSave('not json'), null);
        assert.equal(parseSave('{"version": 999}'), null);
        assert.equal(parseSave('[]'), null);
    });
});
