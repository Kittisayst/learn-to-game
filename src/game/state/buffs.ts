// Active timed potion buffs (Swiftness, Ironbark). Pure: no Phaser.
export type BuffKind = 'swift' | 'ironbark';

export interface ActiveBuff
{
    kind: BuffKind;
    remainingMs: number;
    durationMs: number;
}

type Listener = () => void;

const active = new Map<BuffKind, { remainingMs: number; durationMs: number }>();
const listeners = new Set<Listener>();
const notify = () => listeners.forEach(fn => fn());

export const SWIFT_MULTIPLIER = 1.35;
export const IRONBARK_DEFENSE = 4;

export const buffs = {
    apply (kind: BuffKind, ms: number)
    {
        active.set(kind, { remainingMs: ms, durationMs: ms });
        notify();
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

    remaining (kind: BuffKind): number
    {
        return Math.max(0, active.get(kind)?.remainingMs ?? 0);
    },

    list (): ActiveBuff[]
    {
        return [...active.entries()].map(([kind, v]) => ({ kind, remainingMs: v.remainingMs, durationMs: v.durationMs }));
    },

    get speedFactor (): number
    {
        return active.has('swift') ? SWIFT_MULTIPLIER : 1;
    },

    get defenseBonus (): number
    {
        return active.has('ironbark') ? IRONBARK_DEFENSE : 0;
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
