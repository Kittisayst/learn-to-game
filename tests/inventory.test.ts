import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { canDiscard, ESSENTIAL_TOOLS, takeStack } from '../src/game/state/containers.ts';
import { hotbar } from '../src/game/state/hotbar.ts';
import { storage } from '../src/game/state/storage.ts';
import { newGame } from './helpers.ts';

describe('discarding items', () =>
{
    it('blocks essential starter tools from being trashed or dropped', () =>
    {
        for (const id of ESSENTIAL_TOOLS)
        {
            assert.equal(canDiscard(id), false, `${id} should not be discardable`);
        }
    });

    it('allows replaceable tools, weapons, seeds, produce and placeables to be discarded', () =>
    {
        for (const id of ['net', 'spear', 'sword', 'turnip_seeds', 'wood', 'turnip', 'chest', 'torch'])
        {
            assert.equal(canDiscard(id), true, `${id} should be discardable`);
        }
    });

    it('takes a stack out of the backpack and notifies listeners', () =>
    {
        newGame();
        let notified = 0;
        const off = hotbar.subscribe(() => { notified++; });

        // Slot 5 starts with 10 turnip_seeds.
        const taken = hotbar.takeAt(5);
        assert.deepEqual(taken, { id: 'turnip_seeds', count: 10 });
        assert.equal(hotbar.slots[5], null);
        assert.equal(notified, 1);

        // Taking from an empty slot does nothing.
        assert.equal(hotbar.takeAt(5), null);
        assert.equal(notified, 1);
        off();
    });

    it('takes a stack out of a storage box', () =>
    {
        newGame();
        const box = storage.at('farm', 1, 1);
        box[0] = { id: 'wood', count: 12 };

        const taken = takeStack(box, 0);
        assert.deepEqual(taken, { id: 'wood', count: 12 });
        assert.equal(box[0], null);
        assert.equal(takeStack(box, 0), null);
    });
});
