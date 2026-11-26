// The maps as shipped, and the clock's effect on how the world looks.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { glowAt, isLit, skyAt } from '../src/game/world/daylight.ts';
import { analyzeMap, type MapJson } from '../src/game/world/MapData.ts';

const dir = new URL('../src/game/maps/', import.meta.url);
const maps: Record<string, MapJson> = Object.fromEntries(readdirSync(dir)
    .filter(file => file.endsWith('.json'))
    .map(file => [file.replace(/\.json$/, ''), JSON.parse(readFileSync(new URL(file, dir), 'utf8'))]));

describe('maps', () =>
{
    for (const [name, json] of Object.entries(maps))
    {
        test(`${name} is valid`, () =>
        {
            assert.deepEqual(analyzeMap(name, json, maps).errors, []);
        });
    }

    // Saves hold tile coordinates, so a map may only grow to the east and south (docs/adr/0004).
    test('where saved things live has not moved', () =>
    {
        assert.deepEqual(maps.farm.spawns.default, { x: 18, y: 10 });
        assert.deepEqual(maps.village.spawns.default, { x: 15, y: 2 });
    });
});

describe('day and night', () =>
{
    test('clear at noon, dark at night', () =>
    {
        assert.equal(skyAt(12 * 60).a, 0);
        assert.ok(skyAt(22 * 60).a > 0.6);
        assert.equal(glowAt(12 * 60), 0);
        assert.equal(glowAt(21 * 60), 1);
    });

    test('shops go dark at closing, neighbours at midnight, home never', () =>
    {
        assert.equal(isLit('shop', 19 * 60), true);
        assert.equal(isLit('shop', 20 * 60), false);
        assert.equal(isLit('home', 23 * 60), true);
        assert.equal(isLit('home', 24 * 60), false);
        assert.equal(isLit('always', 25 * 60), true);
    });
});
