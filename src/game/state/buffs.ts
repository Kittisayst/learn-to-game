// Active timed potion buffs (Swiftness, Ironbark) & [B] Power-Release Buff Auras. Pure: no Phaser.
import type { BuffSkillId } from '../skills/skillTree.ts';

export type BuffKind = 'swift' | 'ironbark' | BuffSkillId;

export interface ActiveBuff
{
    kind: BuffKind;
    remainingMs: number;
    durationMs: number;
}

export const POWER_BUFF_KINDS: readonly BuffSkillId[] = [
    'focus_aura',
    'crimson_berserk',
    'tempest_focus',
    'solar_aegis',
];

type Listener = () => void;

const active = new Map<BuffKind, { remainingMs: number; durationMs: number; extendedMs: number }>();
const listeners = new Set<Listener>();
const notify = () => listeners.forEach(fn => fn());

export const SWIFT_MULTIPLIER = 1.35;
export const IRONBARK_DEFENSE = 4;

const isPowerBuff = (kind: BuffKind): kind is BuffSkillId =>
    (POWER_BUFF_KINDS as readonly string[]).includes(kind);

export const buffs = {
    apply (kind: BuffKind, ms: number)
    {
        // Only one Power-Release aura can be active at a time; potions stack freely with it.
        if (isPowerBuff(kind))
        {
            for (const p of POWER_BUFF_KINDS)
            {
                if (p !== kind) { active.delete(p); }
            }
        }
        active.set(kind, { remainingMs: ms, durationMs: ms, extendedMs: 0 });
        notify();
    },

    /** Extend an active buff up to `maxBonusMs` total extra duration (e.g. Crimson Berserk kill extension). */
    extend (kind: BuffKind, addMs: number, maxBonusMs: number): boolean
    {
        const entry = active.get(kind);
        if (!entry || addMs <= 0) { return false; }
        const room = Math.max(0, maxBonusMs - entry.extendedMs);
        const delta = Math.min(addMs, room);
        if (delta <= 0) { return false; }
        entry.remainingMs += delta;
        entry.durationMs = Math.max(entry.durationMs, entry.remainingMs);
        entry.extendedMs += delta;
        notify();
        return true;
    },

    tick (deltaMs: number)
    {
        if (active.size === 0 || deltaMs <= 0) { return; }
        let changed = false;
        for (const [kind, entry] of active)
        {
            entry.remainingMs -= deltaMs;
            if (entry.remainingMs <= 0)
            {
                active.delete(kind);
                changed = true;
            }
        }
        if (changed) { notify(); }
    },

    has (kind: BuffKind): boolean
    {
        return active.has(kind);
    },

    remaining (kind: BuffKind): number
    {
        return Math.max(0, active.get(kind)?.remainingMs ?? 0);
    },

    /** Currently active [B] Power-Release buff aura, if any. */
    get activePowerBuff (): (ActiveBuff & { kind: BuffSkillId }) | null
    {
        for (const kind of POWER_BUFF_KINDS)
        {
            const entry = active.get(kind);
            if (entry)
            {
                return { kind, remainingMs: entry.remainingMs, durationMs: entry.durationMs };
            }
        }
        return null;
    },

    list (): ActiveBuff[]
    {
        return [...active.entries()].map(([kind, v]) => ({ kind, remainingMs: v.remainingMs, durationMs: v.durationMs }));
    },

    get speedFactor (): number
    {
        let mult = active.has('swift') ? SWIFT_MULTIPLIER : 1;
        if (active.has('focus_aura')) { mult *= 1.12; }
        else if (active.has('crimson_berserk')) { mult *= 1.20; }
        else if (active.has('tempest_focus')) { mult *= 1.30; }
        return mult;
    },

    get defenseBonus (): number
    {
        return (active.has('ironbark') ? IRONBARK_DEFENSE : 0)
            + (active.has('solar_aegis') ? 12 : 0);
    },

    get attackFactor (): number
    {
        if (active.has('crimson_berserk')) { return 1.40; }
        if (active.has('focus_aura')) { return 1.15; }
        return 1;
    },

    /** Multiplier on attack cooldown (< 1 = faster swings/shots). */
    get attackCooldownFactor (): number
    {
        if (active.has('crimson_berserk') || active.has('tempest_focus')) { return 0.75; }
        return 1;
    },

    /** Bonus critical hit chance from Power Buffs. */
    get critBonus (): number
    {
        return active.has('tempest_focus') ? 0.35 : 0;
    },

    /** Multiplier on dodge roll cooldown (< 1 = faster re-dodge). */
    get dodgeCooldownFactor (): number
    {
        return active.has('tempest_focus') ? 0.5 : 1;
    },

    /** Multiplier on Watchtower arrow damage while Solar Aegis is active. */
    get towerDamageFactor (): number
    {
        return active.has('solar_aegis') ? 1.35 : 1;
    },

    clear ()
    {
        if (active.size === 0) { return; }
        active.clear();
        notify();
    },

    subscribe (listener: Listener): () => void
    {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
    },
};
