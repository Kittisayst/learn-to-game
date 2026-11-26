import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { SNEAK } from '../src/game/config.ts';
import {
    isCalm, nearestThreat, stepCritter, turnUp, vanish, type Critter, type Surroundings,
} from '../src/game/critters/brain.ts';
import { isAbout, SPECIES, type Species } from '../src/game/critters/species.ts';
import { getItem } from '../src/game/items/items.ts';
import { seeded } from './helpers.ts';

/** The net's reach at level 0 (systems/NetCatching.ts). */
const NET_REACH = 24;
const FAR = { x: -1000, y: -1000 };

/** Habitat spots on a grid, three tiles apart, with nobody near. */
function surroundings (species: Species): Surroundings
{
    const z = species.habitat === 'grass' ? 0 : species.habitat === 'tree' ? 34 : 8;
    const spots = Array.from({ length: 36 }, (_, i) => ({ x: (i % 6) * 48 + 8, y: Math.floor(i / 6) * 48 + 8, z }));
    return { spots, threats: [FAR], active: true, random: seeded(11) };
}

const run = (critter: Critter, species: Species, around: Surroundings, ms: number) =>
{
    for (let t = 0; t < ms; t += 16) { stepCritter(critter, species, around, 16); }
};

for (const species of SPECIES)
{
    describe(species.id, () =>
    {
        const appear = (around: Surroundings) =>
        {
            const critter = turnUp(species, around);
            assert.ok(critter);
            return critter;
        };

        test('stays calm while nobody is near', () =>
        {
            const around = surroundings(species);
            const critter = appear(around);
            for (let t = 0; t < 30000; t += 16)
            {
                stepCritter(critter, species, around, 16);
                assert.ok(isCalm(critter), `frightened at ${t}ms`);
            }
        });

        test('flees whoever comes close, and gets away', () =>
        {
            const around = surroundings(species);
            let escaped = 0;
            for (let n = 0; n < 50; n++)
            {
                const critter = appear(around);
                const threat = { x: critter.x + 6, y: critter.y + 4 };
                const near = { ...around, threats: [threat] };
                stepCritter(critter, species, near, 16);
                const fled = critter.mode === 'flee';
                run(critter, species, near, 4000);
                if (fled && ((critter.mode as string) === 'gone' || nearestThreat(critter, [threat]) >= species.scare * 16)) { escaped++; }
            }
            assert.ok(escaped >= 47, `${escaped}/50 got away`);
        });

        test('villagers frighten it too', () =>
        {
            const around = surroundings(species);
            const critter = appear(around);
            stepCritter(critter, species, { ...around, threats: [FAR, { x: critter.x, y: critter.y + 8 }] }, 16);
            assert.equal(critter.mode, 'flee');
        });

        test('leaves outside its hours and comes back', () =>
        {
            const around = surroundings(species);
            const critter = appear(around);
            const asleep = { ...around, active: false };
            run(critter, species, asleep, 15000);
            assert.equal(critter.mode, 'gone');
            run(critter, species, asleep, 90000);
            assert.equal(critter.mode, 'gone');
            run(critter, species, around, 200);
            assert.notEqual(critter.mode, 'gone');
        });

        test('never turns up beside someone', () =>
        {
            const around = surroundings(species);
            assert.equal(turnUp(species, { ...around, threats: around.spots }), null);
        });

        if (!species.catch) { return; }

        test('can be netted by sneaking up', () =>
        {
            assert.ok(getItem(species.catch!.item)?.sellPrice, 'what the net gives can be sold');

            const around = surroundings(species);
            const critter = appear(around);
            const threat = { x: critter.x + NET_REACH * 0.85, y: critter.y, scale: SNEAK.noticed };
            stepCritter(critter, species, { ...around, threats: [threat] }, 16);
            assert.ok(isCalm(critter), 'it should not notice a sneaking player within reach');

            vanish(critter, species);
            assert.equal(critter.mode, 'gone');
        });
    });
}

describe('hours and kinds', () =>
{
    const kind = (id: string) => SPECIES.find(s => s.id === id)!;

    test('birds by day, fireflies by night', () =>
    {
        assert.equal(isAbout(kind('bird'), 6 * 60), true);
        assert.equal(isAbout(kind('bird'), 18 * 60), false);
        assert.equal(isAbout(kind('firefly'), 25 * 60), true);
        assert.equal(isAbout(kind('firefly'), 12 * 60), false);
    });

    test('birds and bats cannot be netted yet', () =>
    {
        assert.deepEqual(SPECIES.filter(s => !s.catch).map(s => s.id), ['bird', 'bat']);
    });
});
