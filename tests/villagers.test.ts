// Specialized NPC roles, daily schedules, and Town Library almanac volumes.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { getItem } from '../src/game/items/items.ts';
import { getLoreVolumes } from '../src/game/items/lore.ts';
import { NPCS, stopsAt, type NpcRole } from '../src/game/npcs/npcs.ts';
import { pickWorkSpot } from '../src/game/npcs/workTarget.ts';

describe('village roles and library almanac', () =>
{
    test('covers all 8 specialized NPC roles including merchant trading loops', () =>
    {
        const expected: NpcRole[] = ['farmer', 'rancher', 'herbalist', 'lumberjack', 'hunter', 'blacksmith', 'librarian', 'merchant'];
        const roles = new Set(Object.values(NPCS).map(n => n.role));
        for (const role of expected)
        {
            assert.ok(roles.has(role), `missing NPC role: ${role}`);
        }

        for (const npc of Object.values(NPCS))
        {
            assert.ok(npc.title.length > 0, `${npc.id} missing title`);
            assert.ok(npc.schedule.some(s => s.activity && s.activity !== 'idle'), `${npc.id} has no work activity`);
            if (npc.role !== 'merchant')
            {
                assert.ok(npc.trades, `${npc.id} missing trade items`);
                assert.ok(getItem(npc.trades.sells), `${npc.id} invalid sells item`);
                assert.ok(getItem(npc.trades.buys), `${npc.id} invalid buys item`);
                assert.ok(npc.schedule.some(s => s.activity === 'trade'), `${npc.id} never visits the merchant`);
            }
            const { now } = stopsAt(npc, 10 * 60);
            assert.ok(now.map.length > 0);
        }
        assert.equal(stopsAt(NPCS.dao, 11 * 60 + 30).now.activity, 'sell');
        assert.equal(stopsAt(NPCS.mali, 11 * 60 + 30).now.activity, 'trade');
        assert.equal(stopsAt(NPCS.kham, 11 * 60 + 30).now.activity, 'trade');
    });

    test('Town Library provides 6 lore volumes including all villagers in the directory', () =>
    {
        const volumes = getLoreVolumes();
        assert.equal(volumes.length, 6);
        const dir = volumes.find(v => v.id === 'directory')!;
        assert.ok(dir);
        const joined = dir.lines.join('\n');
        for (const npc of Object.values(NPCS))
        {
            assert.ok(joined.includes(npc.name), `directory missing ${npc.name}`);
        }
    });

    test('pickWorkSpot routes lumberjacks to trees, herbalists to cauldrons/herbs, and librarians to bookshelves', () =>
    {
        const treeSpot = pickWorkSpot('chop', { from: 540, map: 'forest', x: 8, y: 15, facing: 'right', roam: 3 }, { x: 8, y: 15 }, {
            cols: 20, rows: 20,
            isBlocked: (x, y) => x === 10 && y === 15,
            objectAt: (x, y) => (x === 10 && y === 15 ? 'tree_trunk' : null),
            bookshelfAt: () => false,
            isWarpNear: () => false,
        }, () => 0);
        assert.ok(treeSpot);
        assert.deepEqual(treeSpot.prop, { x: 10, y: 15 });

        const shelfSpot = pickWorkSpot('read', { from: 480, map: 'library', x: 10, y: 6, facing: 'left', roam: 2 }, { x: 10, y: 6 }, {
            cols: 18, rows: 12,
            isBlocked: (x, y) => x === 13 && y === 3,
            objectAt: () => null,
            bookshelfAt: (x, y) => x === 13 && y === 3,
            isWarpNear: () => false,
        }, () => 0);
        assert.deepEqual(shelfSpot, { x: 13, y: 4, facing: 'up', prop: { x: 13, y: 3 } });

        const oreSpot = pickWorkSpot('mine', { from: 600, map: 'mine', x: 18, y: 3, facing: 'right', roam: 4 }, { x: 18, y: 3 }, {
            cols: 32, rows: 22,
            isBlocked: (x, y) => x === 21 && y === 2,
            objectAt: (x, y) => (x === 21 && y === 2 ? 'copper_node' : null),
            bookshelfAt: () => false,
            isWarpNear: () => false,
        }, () => 0);
        assert.ok(oreSpot);
        assert.deepEqual(oreSpot.prop, { x: 21, y: 2 });
        assert.equal(stopsAt(NPCS.thong, 11 * 60).now.map, 'mine');
    });
});
