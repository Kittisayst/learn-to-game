// Holding things: which side, which way round, how big, in front of the body or behind it.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { heldPose } from '../src/game/entities/held.ts';
import { ITEMS } from '../src/game/items/items.ts';

const { hoe, axe, watering_can: can, turnip, torch } = ITEMS;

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

    test('points away from the body, the watering can included', () =>
    {
        // A hoe is drawn pointing right, a watering can pointing left.
        assert.equal(heldPose(hoe, 'right', false).flip, false);
        assert.equal(heldPose(hoe, 'left', false).flip, true);
        assert.equal(heldPose(can, 'right', false).flip, true);
        assert.equal(heldPose(can, 'left', false).flip, false);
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
});
