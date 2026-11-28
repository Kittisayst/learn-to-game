// Enemy target lock-on selection, cycling, and elastic break range.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { cycleLockTarget, LOCK_ON, pickLockTarget, shouldKeepLock, type LockCandidate } from '../src/game/systems/LockOn.ts';

const origin = { x: 100, y: 100 };

describe('target lock-on', () =>
{
    test('picks the closest enemy within acquireRange and ignores those too far away', () =>
    {
        const enemies: LockCandidate[] = [
            { id: 'far', x: 100 + LOCK_ON.acquireRange + 10, y: 100 },
            { id: 'near', x: 140, y: 100 },
            { id: 'mid', x: 190, y: 100 },
        ];
        assert.equal(pickLockTarget(origin, enemies)?.id, 'near');
        assert.equal(pickLockTarget(origin, [enemies[0]]), null);
    });

    test('prefers an enemy ahead of the player over one slightly behind at equal distance', () =>
    {
        const enemies: LockCandidate[] = [
            { id: 'behind', x: 50, y: 100 },
            { id: 'ahead', x: 155, y: 100 },
        ];
        assert.equal(pickLockTarget(origin, enemies, { x: 1, y: 0 })?.id, 'ahead');
    });

    test('cycles through all nearby targets cleanly in order and wraps around', () =>
    {
        const enemies: LockCandidate[] = [
            { id: 'right', x: 150, y: 100 },
            { id: 'down', x: 100, y: 150 },
            { id: 'left', x: 50, y: 100 },
        ];
        const first = cycleLockTarget(origin, enemies, 'right');
        const second = cycleLockTarget(origin, enemies, first!.id);
        const third = cycleLockTarget(origin, enemies, second!.id);
        assert.deepEqual([first?.id, second?.id, third?.id], ['down', 'left', 'right']);
    });

    test('keeps lock until target exceeds elastic breakRange', () =>
    {
        assert.equal(shouldKeepLock(origin, { id: 'edge', x: 100 + LOCK_ON.breakRange, y: 100 }), true);
        assert.equal(shouldKeepLock(origin, { id: 'gone', x: 100 + LOCK_ON.breakRange + 1, y: 100 }), false);
        assert.equal(shouldKeepLock(origin, null), false);
    });
});
