import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { clock } from '../src/game/state/clock.ts';
import { gates } from '../src/game/state/gates.ts';
import { placed } from '../src/game/state/placed.ts';
import { soil } from '../src/game/state/soil.ts';
import { findApproach, findCastSpot } from '../src/game/systems/Approach.ts';
import { resolveAction, type ActingItem } from '../src/game/systems/Farming.ts';
import { AREA_EFFECT, toolArea } from '../src/game/systems/ToolArea.ts';
import { newGame, tile } from './helpers.ts';

const tool = (id: string): ActingItem => ({ id, name: id, kind: 'tool' });
const hoe = tool('hoe');
const can = tool('watering_can');

describe('what an action does', () =>
{
    test('the hoe tills bare farm ground only', () =>
    {
        assert.equal(resolveAction(hoe, tile({ tillable: true })).effect, 'till');
        assert.equal(resolveAction(hoe, tile()).effect, null);
        assert.equal(resolveAction(hoe, tile({ tillable: true, soil: 'tilled' })).effect, null);
        assert.equal(resolveAction(hoe, tile({ tillable: true, objects: 'rock' })).effect, null);
    });

    test('seeds need tilled, empty soil', () =>
    {
        const seed: ActingItem = { id: 'turnip_seeds', name: 'Seeds', kind: 'seed' };
        assert.equal(resolveAction(seed, tile({ soil: 'tilled' })).effect, 'plant');
        assert.equal(resolveAction(seed, tile()).effect, null);
        assert.equal(resolveAction(seed, tile({ soil: 'tilled', crop: { name: 'Turnip', ripe: false } })).effect, null);
    });

    test('a ripe crop is harvested by hand', () =>
    {
        assert.equal(resolveAction(undefined, tile({ soil: 'watered', crop: { name: 'Turnip', ripe: true } })).effect, 'harvest');
    });

    test('the rod casts on water only', () =>
    {
        assert.equal(resolveAction(tool('fishing_rod'), tile({ water: true })).effect, 'cast');
        assert.equal(resolveAction(tool('fishing_rod'), tile()).effect, null);
    });

    test('coop, hens and village shops work whatever is held', () =>
    {
        const feed: ActingItem = { id: 'chicken_feed', name: 'Feed', kind: 'produce' };
        assert.equal(resolveAction(feed, tile({ coop: true })).effect, 'feed');
        assert.equal(resolveAction(undefined, tile({ coop: true })).effect, 'collect');
        assert.equal(resolveAction(hoe, tile({ hen: true })).effect, 'pet');
        assert.equal(resolveAction(hoe, tile({ service: 'general' })).effect, 'shop');
        assert.equal(resolveAction(hoe, tile({ service: 'smith' })).effect, 'smith');
    });

    test('gates swing; a placed one is picked up with the axe', () =>
    {
        assert.equal(resolveAction(undefined, tile({ objects: 'gate' })).effect, 'gate');
        assert.equal(resolveAction(tool('axe'), tile({ objects: 'gate_open' })).effect, 'gate');

        const mine = tile({ objects: 'gate', placed: { item: 'gate', name: 'Gate', empty: true } });
        assert.equal(resolveAction(undefined, mine).effect, 'gate');
        assert.equal(resolveAction(tool('axe'), mine).effect, 'pickup');
    });

    test('a campfire takes wood, cooks for anything else, and comes up with the axe', () =>
    {
        const wood: ActingItem = { id: 'wood', name: 'Wood', kind: 'produce' };
        const fire = (lit: boolean, hasRoom: boolean) => tile({
            objects: 'campfire', placed: { item: 'campfire', name: 'Campfire', empty: true }, fire: { lit, hasRoom },
        });
        assert.equal(resolveAction(wood, fire(false, true)).effect, 'stoke');
        assert.equal(resolveAction(wood, fire(true, false)).effect, null);
        assert.equal(resolveAction(undefined, fire(true, true)).effect, 'cook');
        assert.equal(resolveAction(hoe, fire(false, true)).effect, 'cook');
        assert.equal(resolveAction(tool('axe'), fire(true, true)).effect, 'pickup');
    });

    test('a chest with things in it stays put', () =>
    {
        const full = tile({ objects: 'chest', placed: { item: 'chest', name: 'Chest', empty: false } });
        assert.equal(resolveAction(tool('axe'), full).effect, null);
    });
});

describe('upgraded tools', () =>
{
    const at = (tiles: { x: number; y: number }[]) => tiles.map(t => `${t.x},${t.y}`);

    test('cover one tile, then a row, then a 3x3 patch starting at the aim', () =>
    {
        assert.deepEqual(at(toolArea(0, { x: 5, y: 5 }, 'up')), ['5,5']);
        assert.deepEqual(at(toolArea(1, { x: 5, y: 5 }, 'left')), ['5,5', '4,5', '3,5']);

        const patch = toolArea(2, { x: 5, y: 5 }, 'down');
        assert.equal(patch.length, 9);
        assert.deepEqual(at(patch)[0], '5,5');
        assert.equal(Math.max(...patch.map(t => t.y)), 7);
        assert.equal(new Set(at(patch)).size, 9);
    });

    test('only the hoe, can and scythe have an area', () =>
    {
        assert.deepEqual(Object.keys(AREA_EFFECT).sort(), ['hoe', 'scythe', 'watering_can']);
        assert.equal(AREA_EFFECT[can.id], 'water');
    });
});

describe('walking up to a tile', () =>
{
    // everything from column 8 east is blocked
    const grid = { cols: 20, rows: 20, isBlocked: (x: number, y: number) => x < 0 || y < 0 || x >= 8 || y >= 20 };

    test('stops next to a solid target', () =>
    {
        const path = findApproach(grid, { x: 0, y: 5 }, { x: 8, y: 5 });
        assert.deepEqual(path?.at(-1), { x: 7, y: 5 });
    });

    test('a cast only needs to come within range', () =>
    {
        assert.equal(findCastSpot(grid, { x: 0, y: 5 }, { x: 10, y: 5 }, 4)?.at(-1)?.x, 6);
        assert.equal(findCastSpot(grid, { x: 0, y: 5 }, { x: 15, y: 5 }, 4), null);
    });
});

describe('the farm overnight', () =>
{
    beforeEach(newGame);

    test('watered crops grow and the soil dries', () =>
    {
        soil.till('farm', 1, 1);
        soil.plant('farm', 1, 1, 'turnip');
        soil.water('farm', 1, 1);
        soil.till('farm', 2, 1);
        soil.plant('farm', 2, 1, 'turnip');
        clock.nextDay();

        assert.equal(soil.at('farm', 1, 1)?.crop?.days, 1);
        assert.equal(soil.at('farm', 2, 1)?.crop?.days, 0);
        assert.equal(soil.at('farm', 1, 1)?.state, 'tilled');
    });

    test('a sprinkler waters its neighbours in the morning', () =>
    {
        soil.till('farm', 4, 4);
        placed.add('farm', 5, 4, 'sprinkler');
        clock.nextDay();

        assert.equal(soil.at('farm', 4, 4)?.state, 'watered');
    });

    test('gates are remembered', () =>
    {
        gates.set('farm', 10, 16, true);
        assert.equal(gates.isShut('farm', 10, 16), true);
        assert.equal(gates.isShut('village', 10, 16), false);
        gates.set('farm', 10, 16, false);
        assert.equal(gates.isShut('farm', 10, 16), false);
    });
});
