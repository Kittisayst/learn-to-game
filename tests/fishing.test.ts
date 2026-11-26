import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { FISH, pickFish } from '../src/game/items/fish.ts';
import { createReel, stepReel, type ReelResult, type ReelState } from '../src/game/systems/Reel.ts';
import { seeded } from './helpers.ts';

/** Play 200 reels with a rule for when to hold; returns how many ended each way. */
function play (difficulty: number, hold: (reel: ReelState) => boolean, start?: (reel: ReelState) => void)
{
    const random = seeded(7);
    const tally = { caught: 0, lost: 0 };

    for (let run = 0; run < 200; run++)
    {
        const reel = createReel(difficulty);
        start?.(reel);
        let result: ReelResult = null;
        for (let i = 0; i < 3600 && !result; i++) { result = stepReel(reel, hold(reel), 1 / 60, random); }
        if (result) { tally[result]++; }
    }
    return tally;
}

describe('reeling in', () =>
{
    const follows = (reel: ReelState) => reel.fish > reel.zone + reel.size / 2 - reel.speed * 0.12;

    for (const fish of FISH)
    {
        test(`following the ${fish.item} lands it most of the time`, () =>
        {
            assert.ok(play(fish.difficulty, follows).caught > 150);
        });

        test(`never holding loses the ${fish.item}`, () =>
        {
            assert.ok(play(fish.difficulty, () => false, reel => { reel.fish = 0.9; }).lost > 150);
        });
    }

    test('a better rod widens the catch zone', () =>
    {
        assert.ok(createReel(0.5, 0.1).size > createReel(0.5).size);
    });
});

describe('what bites', () =>
{
    test('catfish only from 17:00', () =>
    {
        const random = seeded(3);
        const morning = new Set(Array.from({ length: 500 }, () => pickFish(6 * 60, random).item));
        const evening = new Set(Array.from({ length: 500 }, () => pickFish(18 * 60, random).item));

        assert.equal(morning.has('catfish'), false);
        assert.equal(evening.has('catfish'), true);
    });
});
