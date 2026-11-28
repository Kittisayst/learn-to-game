// Melee combo chain and perfect-dodge counter-crit rules.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
    armCounter,
    COMBO,
    consumeCounter,
    createCombo,
    hasCounter,
    nextStep,
    resetCombo,
    strikeDamage,
} from '../src/game/systems/Combo.ts';

describe('melee combo', () =>
{
    test('cycles 1 -> 2 -> 3 -> 1 when attacks stay within the combo window', () =>
    {
        const state = createCombo();
        assert.equal(nextStep(state, 1000, 400), 1);
        assert.equal(nextStep(state, 1500, 400), 2);
        assert.equal(nextStep(state, 2000, 400), 3);
        assert.equal(nextStep(state, 2500, 400), 1);
    });

    test('resets to step 1 once the combo window expires', () =>
    {
        const state = createCombo();
        assert.equal(nextStep(state, 1000, 400), 1);
        assert.equal(nextStep(state, 1400 + COMBO.window + 1, 400), 1);
    });

    test('resetCombo clears the chain without clearing an armed counter', () =>
    {
        const state = createCombo();
        nextStep(state, 1000, 400);
        armCounter(state, 1100);
        resetCombo(state);

        assert.equal(hasCounter(state, 1500), true);
        assert.equal(nextStep(state, 1500, 400), 1);
    });
});

describe('counter-crit after a perfect dodge', () =>
{
    test('stays active for counterWindow and is consumed once on hit', () =>
    {
        const state = createCombo();
        armCounter(state, 1000);

        assert.equal(hasCounter(state, 1000 + COMBO.counterWindow - 1), true);
        assert.equal(consumeCounter(state, 1500), true);
        assert.equal(hasCounter(state, 1501), false);
        assert.equal(consumeCounter(state, 1501), false);
    });

    test('expires if no hit lands in time', () =>
    {
        const state = createCombo();
        armCounter(state, 1000);
        assert.equal(hasCounter(state, 1000 + COMBO.counterWindow), false);
        assert.equal(consumeCounter(state, 1000 + COMBO.counterWindow), false);
    });

    test('applies finisher and counter multipliers and stacks them cleanly', () =>
    {
        assert.deepEqual(strikeDamage(20, 1, false), { damage: 20, crit: false, finisher: false });
        assert.deepEqual(strikeDamage(20, 2, false), { damage: 20, crit: false, finisher: false });
        assert.deepEqual(strikeDamage(20, 3, false), {
            damage: Math.round(20 * COMBO.finisherBonus),
            crit: false,
            finisher: true,
        });
        assert.deepEqual(strikeDamage(20, 1, true), {
            damage: Math.round(20 * COMBO.counterBonus),
            crit: true,
            finisher: false,
        });
        assert.deepEqual(strikeDamage(20, 3, true), {
            damage: Math.round(20 * COMBO.finisherBonus * COMBO.counterBonus),
            crit: true,
            finisher: true,
        });
    });
});
