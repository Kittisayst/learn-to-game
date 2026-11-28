// Melee combo chain and perfect-dodge counter-crit rules. Pure (no Phaser) so Node can test them.
// Numbers are mirrored in docs/game/combat.md (checked by tests/docs.test.ts).

export const COMBO = {
    /** Number of hits in a melee combo chain (1 -> 2 -> 3 finisher). */
    steps: 3,
    /** Ms after an attack's cooldown finishes during which the next strike continues the chain. */
    window: 850,
    /** Damage multiplier on the final hit of the combo. */
    finisherBonus: 1.35,
    /** Ms after a perfect dodge during which the next landed strike is a counter-crit. */
    counterWindow: 2000,
    /** Damage multiplier on a counter-crit after a perfect dodge. */
    counterBonus: 1.5,
} as const;

export interface ComboState
{
    /** Current combo step (0 = none, 1..COMBO.steps). */
    step: number;
    /** Game time (ms) when the last attack began. */
    lastAttackAt: number;
    /** Cooldown (ms) of the last attack. */
    lastCooldown: number;
    /** Game time (ms) until which the next landed hit is a counter-crit. */
    counterUntil: number;
}

export function createCombo (): ComboState
{
    return {
        step: 0,
        lastAttackAt: -Infinity,
        lastCooldown: 0,
        counterUntil: -Infinity,
    };
}

/** Advance the combo when an attack starts, or restart at step 1 if the chain expired. */
export function nextStep (state: ComboState, now: number, cooldown: number): number
{
    const expiresAt = state.lastAttackAt + state.lastCooldown + COMBO.window;
    if (state.step > 0 && now <= expiresAt)
    {
        state.step = (state.step % COMBO.steps) + 1;
    }
    else
    {
        state.step = 1;
    }
    state.lastAttackAt = now;
    state.lastCooldown = cooldown;
    return state.step;
}

/** Break the current combo chain (e.g. when hit or switching weapon). Keeps any armed counter-crit. */
export function resetCombo (state: ComboState)
{
    state.step = 0;
    state.lastAttackAt = -Infinity;
    state.lastCooldown = 0;
}

/** Arm the counter-crit buff after a successful dodge. */
export function armCounter (state: ComboState, now: number)
{
    state.counterUntil = now + COMBO.counterWindow;
}

/** True while a counter-crit buff is active. */
export function hasCounter (state: ComboState, now: number): boolean
{
    return now < state.counterUntil;
}

/** Consume an active counter-crit buff on impact; returns true if the hit is a counter-crit. */
export function consumeCounter (state: ComboState, now: number): boolean
{
    if (!hasCounter(state, now)) { return false; }
    state.counterUntil = -Infinity;
    return true;
}

export interface StrikeResult
{
    damage: number;
    crit: boolean;
    finisher: boolean;
}

/** Apply combo finisher and counter-crit multipliers to a weapon's base damage. */
export function strikeDamage (baseDamage: number, step: number, counter: boolean): StrikeResult
{
    const finisher = step === COMBO.steps;
    const mult = (finisher ? COMBO.finisherBonus : 1) * (counter ? COMBO.counterBonus : 1);
    return {
        damage: Math.round(baseDamage * mult),
        crit: counter,
        finisher,
    };
}
