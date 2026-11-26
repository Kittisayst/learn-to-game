// The player's strength: tool work spends it, food and sleep bring it back. Pure: no Phaser.

export const MAX_ENERGY = 100;
/** What you wake with after passing out instead of going to bed. */
export const PASSED_OUT_ENERGY = 50;

/** Energy per use of each tool. A bigger area from an upgrade costs no more. */
export const TOOL_COST: Record<string, number> = {
    hoe: 2,
    watering_can: 2,
    scythe: 2,
    axe: 4,
    pickaxe: 4,
    fishing_rod: 3,
    net: 1,
};

type Listener = () => void;

let value = MAX_ENERGY;
const listeners = new Set<Listener>();

function set (next: number)
{
    value = Math.max(0, Math.min(MAX_ENERGY, next));
    listeners.forEach(listener => listener());
}

export const energy = {
    get value (): number { return value; },
    /** Too tired to work. */
    get exhausted (): boolean { return value <= 0; },
    get isFull (): boolean { return value >= MAX_ENERGY; },

    /** Use a tool. While there is any energy left the swing goes through. */
    spend (tool: string)
    {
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
        set(passedOut ? PASSED_OUT_ENERGY : MAX_ENERGY);
    },

    restore (saved: number)
    {
        set(saved);
    },

    reset ()
    {
        set(MAX_ENERGY);
    },

    subscribe (listener: Listener): () => void
    {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
    },
};
