import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { createBeast, stepBeastTarget } from '../src/game/beasts/brain.ts';
import { BEASTS } from '../src/game/beasts/species.ts';
import { TILE_SIZE } from '../src/game/config.ts';
import {
    createGuard,
    GUARD_MAX_HP,
    GUARD_RECOVER_MS,
    guardsOnDuty,
    hurtGuard,
    NIGHT_SHIFT_MINUTES,
    stepGuard,
    VILLAGE_GUARDS,
} from '../src/game/guards/guardBrain.ts';
import {
    isRaidCleared,
    isRaidDay,
    isRaidTime,
    markRaidCleared,
    RAID_WAVES,
} from '../src/game/guards/raid.ts';
import { social } from '../src/game/state/social.ts';
import village from '../src/game/maps/village.json' with { type: 'json' };
import { parseMap } from '../src/game/world/MapData.ts';

const villageMap = parseMap('village', village);
const openGrid = {
    cols: villageMap.cols,
    rows: villageMap.rows,
    isBlocked: (tx: number, ty: number) =>
        tx < 0 || ty < 0 || tx >= villageMap.cols || ty >= villageMap.rows || villageMap.solid[ty][tx],
};
const blockedPx = (x: number, y: number) => openGrid.isBlocked(Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE));

describe('Village Guard NPCs & Night Goblin Raids', () =>
{
    beforeEach(() =>
    {
        social.reset();
    });

    it('deploys 2 guards during daytime (06:00-18:59) and 5 guards during night watch (>= 19:00)', () =>
    {
        assert.equal(guardsOnDuty(6 * 60).length, 2);
        assert.equal(guardsOnDuty(12 * 60).length, 2);
        assert.equal(guardsOnDuty(18 * 60 + 59).length, 2);
        assert.equal(guardsOnDuty(NIGHT_SHIFT_MINUTES).length, 5);
        assert.equal(guardsOnDuty(23 * 60).length, 5);

        // Every patrol waypoint and raid gate spawn sits on a walkable tile of 96x54 village.json
        for (const g of VILLAGE_GUARDS)
        {
            for (const wp of g.route)
            {
                assert.equal(openGrid.isBlocked(wp.x, wp.y), false, `Guard ${g.id} waypoint (${wp.x},${wp.y}) is blocked`);
            }
        }
        for (const wave of RAID_WAVES)
        {
            for (const spec of wave)
            {
                assert.equal(openGrid.isBlocked(spec.x, spec.y), false, `Raid spawn (${spec.x},${spec.y}) is blocked`);
            }
        }
    });

    it('transitions guard HFSM from patrol -> chase -> attack -> recover (15s) -> revive cleanly', () =>
    {
        const def = VILLAGE_GUARDS[0];
        const guard = createGuard(def, 0);
        assert.equal(guard.mode, 'patrol');
        assert.equal(guard.hp, GUARD_MAX_HP);

        // Spot a nearby goblin within detectRange (10 tiles) -> alert & chase
        const goblin = { id: 'goblin_1', x: guard.x + 4 * TILE_SIZE, y: guard.y };
        const first = stepGuard(guard, def, { grid: openGrid, threats: [goblin], allies: [], blocked: blockedPx }, 50);
        assert.equal(first.alerted, true);
        assert.equal(guard.mode, 'chase');

        // Advance guard until it reaches melee range and lands a halberd strike
        let struck: string | null = null;
        for (let i = 0; i < 60 && !struck; i++)
        {
            const res = stepGuard(guard, def, { grid: openGrid, threats: [goblin], allies: [], blocked: blockedPx }, 50);
            if (res.struckId) { struck = res.struckId; }
        }
        assert.equal(struck, 'goblin_1');
        assert.equal(guard.mode, 'attack');

        // Knock guard to 0 HP -> kneeling recovery for 15 seconds, then revives at full HP
        const downed = hurtGuard(guard, GUARD_MAX_HP + 10);
        assert.equal(downed, true);
        assert.equal(guard.mode, 'recover');
        assert.equal(guard.hp, 0);

        let revived = false;
        for (let t = 0; t < GUARD_RECOVER_MS + 100; t += 500)
        {
            const res = stepGuard(guard, def, { grid: openGrid, threats: [goblin], allies: [], blocked: blockedPx }, 500);
            if (res.revived) { revived = true; break; }
        }
        assert.equal(revived, true);
        assert.equal(guard.mode, 'patrol');
        assert.equal(guard.hp, GUARD_MAX_HP);
    });

    it('schedules Blood/Goblin Raid Night every 3 days at 19:00 with 3 escalating waves & Chief Boss', () =>
    {
        assert.equal(isRaidDay(1), false);
        assert.equal(isRaidDay(2), false);
        assert.equal(isRaidDay(3), true);
        assert.equal(isRaidDay(6), true);

        assert.equal(isRaidTime(3, 18 * 60), false);
        assert.equal(isRaidTime(3, 19 * 60), true);

        assert.equal(RAID_WAVES.length, 3);
        assert.equal(RAID_WAVES[0].length, 4);
        assert.equal(RAID_WAVES[1].length, 6);
        assert.ok(RAID_WAVES[2].some(s => s.id === 'goblin_chief'));

        assert.equal(isRaidCleared(3), false);
        markRaidCleared(3);
        assert.equal(isRaidCleared(3), true);
        assert.equal(isRaidCleared(6), false);
    });

    it('lets raiding Goblins march toward village center and target nearest Village Guard or Player', () =>
    {
        const def = BEASTS.goblin_scout;
        const goblin = createBeast(def, { x: 90 * TILE_SIZE, y: 10 * TILE_SIZE });
        goblin.marchTarget = { x: 32 * TILE_SIZE, y: 10 * TILE_SIZE };

        const startX = goblin.x;
        // Player & guard far away -> goblin marches west toward village center
        stepBeastTarget(goblin, def, {
            player: { x: 10 * TILE_SIZE, y: 10 * TILE_SIZE },
            targets: [{ id: 'player', x: 10 * TILE_SIZE, y: 10 * TILE_SIZE }],
            blocked: blockedPx,
        }, 500);
        assert.ok(goblin.x < startX, 'Goblin should march west toward village center');

        // Place a Village Guard right next to the goblin while player stays far away -> goblin winds up (680ms) then attacks guard!
        const guardTarget = { id: 'guard_east', x: goblin.x - 10, y: goblin.y };
        let sawWindup = false;
        let hitId: string | null = null;
        for (let i = 0; i < 40 && !hitId; i++)
        {
            hitId = stepBeastTarget(goblin, def, {
                player: { x: 10 * TILE_SIZE, y: 10 * TILE_SIZE },
                targets: [{ id: 'player', x: 10 * TILE_SIZE, y: 10 * TILE_SIZE }, guardTarget],
                blocked: blockedPx,
            }, 50);
            if (goblin.mode === 'windup') { sawWindup = true; }
        }
        assert.equal(sawWindup, true);
        assert.equal(hitId, 'guard_east');
    });
});
