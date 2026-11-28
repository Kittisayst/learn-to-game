// Ranged arrow flight, wall collision, range expiry, and target hits.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ARROW, createProjectile, stepProjectile } from '../src/game/systems/Projectiles.ts';

describe('ranged projectiles', () =>
{
    test('flies straight along normalized direction and hits a target in its path', () =>
    {
        const arrow = createProjectile({ x: 0, y: 0 }, { x: 10, y: 0 }, 16, false);
        const enemy = { id: 'slime', x: 60, y: 0 };

        const first = stepProjectile(arrow, 100, () => false, [enemy]);
        assert.equal(first.kind, 'flying');
        assert.ok(arrow.x > 20 && arrow.x < 40);

        const second = stepProjectile(arrow, 200, () => false, [enemy]);
        assert.equal(second.kind, 'hit');
        if (second.kind === 'hit') { assert.equal(second.target.id, 'slime'); }
    });

    test('stops on solid walls and expires past maxRange', () =>
    {
        const wallArrow = createProjectile({ x: 0, y: 0 }, { x: 1, y: 0 }, 16);
        assert.equal(stepProjectile(wallArrow, 500, x => x >= 40, []).kind, 'wall');

        const farArrow = createProjectile({ x: 0, y: 0 }, { x: 1, y: 0 }, 16);
        assert.equal(stepProjectile(farArrow, 1000, () => false, []).kind, 'expired');
        assert.ok(farArrow.traveled >= ARROW.range);
    });
});
