import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
    canStart, cancel, createDodge, DODGE, isRolling, isSafe, phase, press, start, takeBuffered, velocity,
} from '../src/game/systems/Dodge.ts';

const RIGHT = { x: 1, y: 0 };

describe('the dodge roll', () =>
{
    test('goes wind-up, safe, recovery, wait, ready', () =>
    {
        const d = createDodge();
        assert.equal(phase(d, 0), 'ready');
        assert.ok(start(d, 1000, RIGHT));

        const at = (ms: number) => phase(d, 1000 + ms);
        assert.equal(at(0), 'windup');
        assert.equal(at(DODGE.duration * DODGE.safeFrom - 1), 'windup');
        assert.equal(at(DODGE.duration * DODGE.safeFrom), 'safe');
        assert.equal(at(DODGE.duration * DODGE.safeTo - 1), 'safe');
        assert.equal(at(DODGE.duration * DODGE.safeTo), 'recovery');
        assert.equal(at(DODGE.duration - 1), 'recovery');
        assert.equal(at(DODGE.duration), 'cooldown');
        assert.equal(at(DODGE.duration + DODGE.cooldown - 1), 'cooldown');
        assert.equal(at(DODGE.duration + DODGE.cooldown), 'ready');
    });

    test('can be hurt at the start and the end, never in the middle', () =>
    {
        const d = createDodge();
        start(d, 0, RIGHT);

        assert.equal(isSafe(d, 0), false, 'wind-up');
        assert.equal(isSafe(d, DODGE.duration * 0.3), true);
        assert.equal(isSafe(d, DODGE.duration * 0.9), false, 'recovery');
        assert.equal(isSafe(d, DODGE.duration + 50), false, 'after');
        // Nothing before the first roll either.
        assert.equal(isSafe(createDodge(), 0), false);
    });

    test('the safe stretch is a fifth of a second or so: long enough to read, short enough to need timing', () =>
    {
        const seconds = DODGE.duration * (DODGE.safeTo - DODGE.safeFrom) / 1000;
        assert.ok(seconds >= 0.15 && seconds <= 0.3, `${seconds}s`);
        assert.ok(DODGE.duration >= 300 && DODGE.duration <= 600);
    });

    test('a second roll waits for the first and its cooldown, and is refused without changing anything', () =>
    {
        const d = createDodge();
        assert.ok(start(d, 0, RIGHT));

        assert.equal(start(d, 100, { x: 0, y: 1 }), false, 'during');
        assert.equal(start(d, DODGE.duration + 10, { x: 0, y: 1 }), false, 'cooldown');
        assert.deepEqual(d.direction, RIGHT);
        assert.equal(d.startedAt, 0);

        assert.ok(canStart(d, DODGE.duration + DODGE.cooldown));
        assert.ok(start(d, DODGE.duration + DODGE.cooldown, { x: 0, y: -1 }));
        assert.deepEqual(d.direction, { x: 0, y: -1 });
    });

    test('goes the way asked at any length, and nowhere without one', () =>
    {
        const d = createDodge();
        assert.equal(start(d, 0, { x: 0, y: 0 }), false);
        assert.equal(isRolling(d, 10), false);

        assert.ok(start(d, 0, { x: 3, y: 4 }));
        assert.ok(Math.abs(d.direction.x - 0.6) < 1e-9 && Math.abs(d.direction.y - 0.8) < 1e-9);
    });

    test('covers the distance, fast at first and slowing', () =>
    {
        const d = createDodge();
        start(d, 0, { x: 3, y: 4 });

        let travelled = 0;
        let last = Infinity;
        for (let ms = 0; ms < DODGE.duration; ms++)
        {
            const v = velocity(d, ms)!;
            const speed = Math.hypot(v.x, v.y);
            assert.ok(speed <= last + 1e-9, 'never speeds up');
            last = speed;
            travelled += speed / 1000;
        }
        assert.ok(Math.abs(travelled - DODGE.distance) < DODGE.distance * 0.02, `${travelled}px`);
        assert.equal(velocity(d, DODGE.duration), null);
        assert.equal(velocity(createDodge(), 0), null);
    });

    test('a press just before a roll is allowed still counts, once', () =>
    {
        const d = createDodge();
        start(d, 0, RIGHT);

        const ready = DODGE.duration + DODGE.cooldown;
        press(d, ready - 100);
        assert.equal(takeBuffered(d, ready), true);
        assert.equal(takeBuffered(d, ready), false, 'used up');
    });

    test('an old press is forgotten, and starting a roll uses the press that began it', () =>
    {
        const d = createDodge();
        press(d, 0);
        assert.equal(takeBuffered(d, DODGE.buffer + 1), false);
        assert.equal(takeBuffered(d, DODGE.buffer + 2), false);

        press(d, 5000);
        assert.ok(start(d, 5000, RIGHT));
        assert.equal(takeBuffered(d, 5001), false, 'the roll already took it');
    });

    test('cancelling ends the roll at once, but the wait carries on', () =>
    {
        const d = createDodge();
        start(d, 0, RIGHT);

        cancel(d, 120);
        assert.equal(isRolling(d, 121), false);
        assert.equal(isSafe(d, 121), false);
        assert.equal(velocity(d, 121), null);
        assert.equal(canStart(d, 120 + DODGE.cooldown - 1), false);
        assert.equal(canStart(d, 120 + DODGE.cooldown), true);

        // Cancelling when nothing is rolling changes nothing.
        const idle = createDodge();
        cancel(idle, 50);
        assert.ok(canStart(idle, 50));
    });
});
