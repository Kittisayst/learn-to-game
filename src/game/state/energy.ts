// The player's strength: tool work spends it, food and sleep bring it back. How much there can be comes from
// level and stats (state/stats.ts). Pure: no Phaser.
import { debugStore } from '../debug/debugStore.ts';
import { BASE_ENERGY, stats } from './stats.ts';

/** How much of the most energy a night gives back (docs/adr/0008): in bed, or passing out. */
export const SLEEP_ENERGY = 0.5;
export const PASS_OUT_ENERGY = 0.25;

/** Energy per use of each tool. A bigger area from an upgrade costs no more. */
export const TOOL_COST: Record<string, number> = {
    hoe: 2,
    watering_can: 2,
    scythe: 2,
    axe: 4,
    pickaxe: 4,
    fishing_rod: 3,
    net: 1,
    spear: 1,
    sword: 1,
    iron_sword: 1,
    iridium_sword: 1,
    bow: 1,
};

type Listener = () => void;

let value = BASE_ENERGY;
const listeners = new Set<Listener>();

function set (next: number)
{
    value = Math.max(0, Math.min(stats.maxEnergy, next));
    listeners.forEach(listener => listener());
}

export const energy = {
    get value (): number { return value; },
    get max (): number { return stats.maxEnergy; },
    /** Too tired to work. */
    get exhausted (): boolean { return value <= 0; },
    get isFull (): boolean { return value >= stats.maxEnergy; },

    /** Use a tool. While there is any energy left the swing goes through. */
    spend (tool: string)
    {
        if (debugStore.getState().godMode) { return; }
        set(value - (TOOL_COST[tool] ?? 0));
    },

    /** Eat something. Returns how much came back. */
    restoreBy (amount: number): number
    {
        const before = value;
        set(value + amount);
        return value - before;
    },

    /** A new morning: sleep brings energy back only so far, and never takes any away. */
    wake (passedOut: boolean)
    {
        set(Math.max(value, Math.round(stats.maxEnergy * (passedOut ? PASS_OUT_ENERGY : SLEEP_ENERGY))));
    },

    restore (saved: number)
    {
        set(saved);
    },

    reset ()
    {
        set(stats.maxEnergy);
    },

    subscribe (listener: Listener): () => void
    {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
    },
};
