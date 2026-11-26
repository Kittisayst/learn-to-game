// Tool upgrades bought from the blacksmith: what each level costs, and what each tool is at. Pure: no Phaser.
import { getItem } from '../items/items.ts';
import { hotbar } from './hotbar.ts';
import { wallet } from './wallet.ts';

export interface UpgradeCost
{
    name: string;
    money: number;
    needs: Record<string, number>;
}

/** Level 1 and level 2, in order. */
export const LEVELS: UpgradeCost[] = [
    { name: 'Copper', money: 500, needs: { stone: 15 } },
    { name: 'Gold', money: 1500, needs: { stone: 30, wood: 30 } },
];

/** Tool item id -> what levels 1 and 2 do. */
export const UPGRADABLE: Record<string, [string, string]> = {
    watering_can: ['waters 3 tiles in a row', 'waters a 3x3 patch'],
    hoe: ['tills 3 tiles in a row', 'tills a 3x3 patch'],
    scythe: ['cuts 3 tiles in a row', 'cuts a 3x3 patch'],
    axe: ['one swing fewer per tree', 'two swings fewer per tree'],
    pickaxe: ['one swing fewer per rock', 'breaks a rock in one swing'],
    fishing_rod: ['wider catch zone', 'much wider catch zone'],
    net: ['catches from farther', 'catches from much farther'],
};

type Listener = () => void;

let levels: Record<string, number> = {};
const listeners = new Set<Listener>();

function emit ()
{
    listeners.forEach(listener => listener());
}

export const upgrades = {
    level (tool: string): number
    {
        return levels[tool] ?? 0;
    },

    /** What the next level costs, or null at the top. */
    next (tool: string): UpgradeCost | null
    {
        return UPGRADABLE[tool] ? LEVELS[this.level(tool)] ?? null : null;
    },

    /** Pay for the next level. Nothing changes if it fails. */
    buy (tool: string): { ok: boolean; message: string }
    {
        const cost = this.next(tool);
        if (!cost) { return { ok: false, message: 'Nothing left to improve' }; }
        if (wallet.money < cost.money) { return { ok: false, message: 'Not enough money' }; }
        if (Object.entries(cost.needs).some(([item, count]) => hotbar.count(item) < count))
        {
            return { ok: false, message: 'Not enough materials' };
        }

        wallet.earn(-cost.money);
        Object.entries(cost.needs).forEach(([item, count]) => hotbar.remove(item, count));
        levels[tool] = this.level(tool) + 1;
        emit();
        return { ok: true, message: `${cost.name} ${getItem(tool)!.name}!` };
    },

    snapshot (): Record<string, number>
    {
        return { ...levels };
    },

    restore (saved: Record<string, number>)
    {
        levels = { ...saved };
        emit();
    },

    reset ()
    {
        this.restore({});
    },

    subscribe (listener: Listener): () => void
    {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
    },
};
