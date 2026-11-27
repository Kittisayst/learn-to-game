// Furniture in maps: what blocks, what doesn't, and the player's own bed.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import house from '../src/game/maps/house.json' with { type: 'json' };
import { analyzeMap, tileInfoAt, type MapJson } from '../src/game/world/MapData.ts';
import { getFurniture } from '../src/game/world/furniture.ts';

const room = (furniture: MapJson['furniture']): MapJson => ({
    layers: { ground: ['wwwww', 'wwwww', 'wwwww'] },
    spawns: { default: { x: 0, y: 2 } },
    furniture,
});

describe('furniture', () =>
{
    test('solid pieces block and a bed is marked as one; rugs and wall pieces do not', () =>
    {
        const { map, errors } = analyzeMap('t', room([
            { type: 'bed_red', x: 0, y: 0 }, { type: 'table', x: 2, y: 0 }, { type: 'rug_red', x: 2, y: 1 }, { type: 'clock', x: 4, y: 0 },
        ]));
        assert.deepEqual(errors, []);
        assert.equal(tileInfoAt(map!, 1, 1)!.objects, 'bed');
        assert.equal(tileInfoAt(map!, 1, 1)!.solid, true);
        assert.equal(tileInfoAt(map!, 3, 0)!.solid, true);
        assert.equal(tileInfoAt(map!, 3, 1)!.solid, false);
        assert.equal(tileInfoAt(map!, 4, 0)!.solid, false);
    });

    test('mistakes are reported', () =>
    {
        assert.ok(analyzeMap('t', room([{ type: 'throne', x: 0, y: 0 }])).errors.length > 0);
        assert.ok(analyzeMap('t', room([{ type: 'table', x: 4, y: 0 }])).errors.length > 0);
        assert.ok(analyzeMap('t', room([{ type: 'table', x: 0, y: 0 }, { type: 'chair', x: 1, y: 0 }])).errors.length > 0);
    });

    test('the player has a bed with a free tile to get out onto beside it', () =>
    {
        const { map } = analyzeMap('house', house as MapJson);
        const bed = (house as MapJson).furniture!.find(f => getFurniture(f.type)!.bed)!;
        const out = house.spawns.bed;
        assert.equal(tileInfoAt(map!, bed.x, bed.y)!.objects, 'bed');
        assert.equal(map!.solid[out.y][out.x], false);
        assert.ok(Math.abs(out.x - bed.x) <= 1 && Math.abs(out.y - bed.y) <= 1);
    });
});
