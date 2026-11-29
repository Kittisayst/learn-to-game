import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { NPCS, stopsAt } from '../src/game/npcs/npcs.ts';
import { pickNpcForageTarget } from '../src/game/npcs/npcForage.ts';
import { huntTrophyFor, pickHuntPrey } from '../src/game/npcs/npcHunt.ts';
import { pickWorkSpot, type WorkMapView } from '../src/game/npcs/workTarget.ts';

describe('Living NPC Ecosystem', () =>
{
    it('pickNpcForageTarget selects nearest ground forageable or ripe berry bush within range', () =>
    {
        const ground = [
            { x: 18, y: 10, item: 'wild_herb' },
            { x: 35, y: 10, item: 'red_mushroom' },
        ];
        const ripeBushes = [
            { x: 14, y: 11 },
        ];

        const nearest = pickNpcForageTarget({ x: 12, y: 10 }, ground, ripeBushes, 18);
        assert.deepEqual(nearest, { kind: 'berry', x: 14, y: 11, item: 'wild_berry' });

        // Once the bush is picked (no longer ripe), Somsi targets the nearest unpicked wild herb.
        const next = pickNpcForageTarget({ x: 12, y: 10 }, ground, [], 18);
        assert.deepEqual(next, { kind: 'ground', x: 18, y: 10, item: 'wild_herb' });

        // Respects maxRange
        assert.equal(pickNpcForageTarget({ x: 12, y: 10 }, [{ x: 40, y: 40, item: 'wild_herb' }], [], 10), null);
    });

    it('pickHuntPrey selects nearest real wild beast while skipping dummies and bosses', () =>
    {
        const candidates = [
            { id: 'farm:dummy:0', species: 'snake', x: 105, y: 100, damage: 0 },
            { id: 'mine:slime_king:0', species: 'slime_king', x: 110, y: 100, damage: 15, boss: true },
            { id: 'forest:boar:1', species: 'boar', x: 160, y: 100, damage: 12 },
            { id: 'forest:snake:0', species: 'snake', x: 130, y: 100, damage: 8 },
        ];

        const prey = pickHuntPrey({ x: 100, y: 100 }, candidates, 144);
        assert.equal(prey?.id, 'forest:snake:0');

        assert.equal(huntTrophyFor('boar'), 'boar_meat');
        assert.equal(huntTrophyFor('snake'), 'snake_skin');
        assert.equal(huntTrophyFor('dhole'), 'hide');
    });

    it('pickWorkSpot positions Boun at sawhorse and Kaeo at tanning_rack', () =>
    {
        const makeView = (propX: number, propY: number, propName: string): WorkMapView => ({
            cols: 64,
            rows: 34,
            isBlocked: (x, y) => x === propX && y === propY,
            objectAt: (x, y) => (x === propX && y === propY ? propName : null),
            bookshelfAt: () => false,
            isWarpNear: () => false,
        });

        const sawSpot = pickWorkSpot(
            'saw',
            { from: 360, map: 'village', x: 33, y: 18, facing: 'up', roam: 1, activity: 'saw' },
            { x: 33, y: 18 },
            makeView(31, 18, 'sawhorse'),
            () => 0
        );
        assert.deepEqual(sawSpot, { x: 31, y: 19, facing: 'up', prop: { x: 31, y: 18 } });

        const butcherSpot = pickWorkSpot(
            'butcher',
            { from: 360, map: 'forest', x: 17, y: 10, facing: 'right', roam: 1, activity: 'butcher' },
            { x: 17, y: 10 },
            makeView(19, 10, 'tanning_rack'),
            () => 0
        );
        assert.deepEqual(butcherSpot, { x: 18, y: 10, facing: 'right', prop: { x: 19, y: 10 } });

        const forgeSpot = pickWorkSpot(
            'forge',
            { from: 360, map: 'village', x: 44, y: 7, facing: 'up', roam: 1, activity: 'forge' },
            { x: 44, y: 7 },
            makeView(45, 6, 'anvil'),
            () => 0
        );
        assert.deepEqual(forgeSpot, { x: 45, y: 7, facing: 'up', prop: { x: 45, y: 6 } });
    });

    it('schedules place Somsi foraging in village, Boun sawing at Carpenter yard, and Kaeo hunting & butchering', () =>
    {
        assert.equal(stopsAt(NPCS.somsi, 8 * 60 + 30).now.map, 'village');
        assert.equal(stopsAt(NPCS.somsi, 8 * 60 + 30).now.activity, 'forage');

        assert.equal(stopsAt(NPCS.boun, 6 * 60 + 30).now.activity, 'saw');
        assert.equal(stopsAt(NPCS.boun, 15 * 60 + 30).now.activity, 'saw');

        assert.equal(stopsAt(NPCS.kaeo, 6 * 60 + 30).now.activity, 'butcher');
        assert.equal(stopsAt(NPCS.kaeo, 10 * 60).now.activity, 'hunt');
        assert.equal(stopsAt(NPCS.kaeo, 15 * 60 + 30).now.activity, 'butcher');
    });
});
