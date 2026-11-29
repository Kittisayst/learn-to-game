// The player's strength: tool work spends it, food and sleep bring it back. How much there can be comes from
// level and stats (state/stats.ts). Pure: no Phaser.
import { debugStore } from '../debug/debugStore.ts';
import { BASE_ENERGY, stats } from './stats.ts';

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

    /** A new morning. */
    wake (passedOut: boolean)
    {
        // Passing out instead of going to bed leaves you half rested.
        set(passedOut ? Math.round(stats.maxEnergy / 2) : stats.maxEnergy);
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
