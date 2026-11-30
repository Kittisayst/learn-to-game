// Holding things: which side, which way round, how big, in front of the body or behind it.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { heldPose } from '../src/game/entities/held.ts';
import { ITEMS } from '../src/game/items/items.ts';
import { facing8FromVector } from '../src/game/systems/Targeting.ts';

const { hoe, axe, watering_can: can, scythe, bow, turnip, torch } = ITEMS;

describe('the thing in hand', () =>
{
    test('is on the side the player faces', () =>
    {
        assert.ok(heldPose(hoe, 'right', false).x > 0);
        assert.ok(heldPose(hoe, 'left', false).x < 0);
    });

    test('is behind the body only when facing away', () =>
    {
        assert.equal(heldPose(hoe, 'up', false).behind, true);
        for (const facing of ['down', 'left', 'right'] as const)
        {
            assert.equal(heldPose(hoe, facing, false).behind, false);
        }
    });

    test('points away from the body, including left-drawn tools (watering can, scythe, bow)', () =>
    {
        // A hoe is drawn pointing right; watering can, scythe, and bow are drawn pointing left.
        assert.equal(heldPose(hoe, 'right', false).flip, false);
        assert.equal(heldPose(hoe, 'left', false).flip, true);
        for (const leftTool of [can, scythe, bow])
        {
            assert.equal(heldPose(leftTool, 'right', false).flip, true, `${leftTool.id} should flip when facing right`);
            assert.equal(heldPose(leftTool, 'left', false).flip, false, `${leftTool.id} should not flip when facing left`);
        }
        // Bow rotates ±45° to stand upright at hand height instead of leaning diagonally
        assert.ok(heldPose(bow, 'right', false).angle > 0);
        assert.ok(heldPose(bow, 'left', false).angle < 0);
        assert.equal(heldPose(hoe, 'right', false).angle, 0);
    });

    test('is smaller and further out when it is not a tool', () =>
    {
        const tool = heldPose(hoe, 'left', false);
        const goods = heldPose(turnip, 'left', false);
        assert.ok(goods.scale < tool.scale);
        assert.ok(goods.x < tool.x);
    });

    test('holds a torch up, the size of a tool', () =>
    {
        const held = heldPose(torch, 'down', false);
        assert.ok(held.y < heldPose(turnip, 'down', false).y);
        assert.equal(held.scale, heldPose(hoe, 'down', false).scale);
    });

    test('dips with the body on a step', () =>
    {
        assert.equal(heldPose(axe, 'down', true).y, heldPose(axe, 'down', false).y + 1);
    });

    test('supports diagonal facings on the matching side and depth', () =>
    {
        assert.ok(heldPose(hoe, 'down_right', false).x > 0);
        assert.equal(heldPose(hoe, 'down_right', false).behind, false);
        assert.ok(heldPose(hoe, 'down_left', false).x < 0);
        assert.equal(heldPose(hoe, 'down_left', false).behind, false);
        assert.ok(heldPose(hoe, 'up_right', false).x > 0);
        assert.equal(heldPose(hoe, 'up_right', false).behind, true);
        assert.ok(heldPose(hoe, 'up_left', false).x < 0);
        assert.equal(heldPose(hoe, 'up_left', false).behind, true);
    });
});

describe('facing8FromVector', () =>
{
    test('maps all 8 compass vectors and preserves fallback on zero', () =>
    {
        assert.equal(facing8FromVector(1, 0, 'down'), 'right');
        assert.equal(facing8FromVector(1, 1, 'down'), 'down_right');
        assert.equal(facing8FromVector(0, 1, 'right'), 'down');
        assert.equal(facing8FromVector(-1, 1, 'down'), 'down_left');
        assert.equal(facing8FromVector(-1, 0, 'down'), 'left');
        assert.equal(facing8FromVector(-1, -1, 'down'), 'up_left');
        assert.equal(facing8FromVector(0, -1, 'down'), 'up');
        assert.equal(facing8FromVector(1, -1, 'down'), 'up_right');
        assert.equal(facing8FromVector(0, 0, 'up_left'), 'up_left');
    });
});
