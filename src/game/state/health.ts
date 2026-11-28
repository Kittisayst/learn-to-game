// The player's health: bees (and later beasts) take it, food and sleep give it back. The most there can be and
// how much a blow costs come from level and stats (state/stats.ts). Pure: no Phaser.
import { debugStore } from '../debug/debugStore.ts';
import { stats } from './stats.ts';

/** How a new day began: in bed, up too late, or after fainting. */
export type Waking = 'bed' | 'late' | 'faint';

/** Health back from eating food worth this much energy. */
export const healFrom = (energy: number): number => Math.round(energy / 2);

/** What fainting costs: a tenth of the money, and never more than this. */
export const faintFine = (money: number): number => Math.min(500, Math.floor(money / 10));

type Listener = () => void;

let value = stats.maxHealth;
const listeners = new Set<Listener>();

function set (next: number)
{
    value = Math.max(0, Math.min(stats.maxHealth, next));
    listeners.forEach(listener => listener());
}

export const health = {
    get value (): number { return value; },
    get max (): number { return stats.maxHealth; },
    get isFull (): boolean { return value >= stats.maxHealth; },
    /** Nothing left: the player faints. */
    get fainted (): boolean { return value <= 0; },

    /** Take a blow. Returns how much was lost after defense. */
    damage (raw: number): number
    {
        if (debugStore.getState().godMode) { return 0; }
        const before = value;
        set(value - stats.damageFrom(raw));
        return before - value;
    },

    /** Lose health that defense does nothing against (poison). */
    lose (amount: number): number
    {
        if (debugStore.getState().godMode) { return 0; }
        const before = value;
        set(value - amount);
        return before - value;
    },

    /** Returns how much came back. */
    heal (amount: number): number
    {
        const before = value;
        set(value + amount);
        return value - before;
    },

    wake (how: Waking)
    {
        const half = Math.round(stats.maxHealth / 2);
        // Dozing off on the ground doesn't heal, but it never leaves you worse than half well.
        set(how === 'bed' ? stats.maxHealth : how === 'faint' ? half : Math.max(value, half));
    },

    restore (saved: number)
    {
        set(saved);
    },

    reset ()
    {
        set(stats.maxHealth);
    },

    subscribe (listener: Listener): () => void
    {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
    },
};
