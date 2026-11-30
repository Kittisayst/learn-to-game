// Harvestable Apple & Orange Fruit Trees that regrow fruit every 3 days. Pure: no Phaser.
// Ready-day per tree is stored in `social` flags (`fruit:<map>:<x>,<y>:<readyDay>`) for save compatibility.
import { social } from './social.ts';

export type FruitKind = 'apple' | 'orange';

export interface FruitTreeSpot
{
    x: number;
    y: number;
    kind: FruitKind;
}

export const FRUIT_REGROW_DAYS = 3;
export const FRUIT_HARVEST_YIELD = 2;

export const FRUIT_TREES: Record<string, readonly FruitTreeSpot[]> = {
    farm: [
        { x: 13, y: 6, kind: 'apple' },
        { x: 24, y: 9, kind: 'orange' },
        { x: 26, y: 15, kind: 'apple' },
        { x: 34, y: 15, kind: 'orange' },
    ],
    village: [
        { x: 18, y: 30, kind: 'apple' },
        { x: 20, y: 29, kind: 'orange' },
        { x: 45, y: 31, kind: 'apple' },
        { x: 70, y: 31, kind: 'orange' },
    ],
};

type Listener = (map: string, x: number, y: number) => void;
const listeners = new Set<Listener>();

function prefixFor (map: string, x: number, y: number): string
{
    return `fruit:${map}:${x},${y}:`;
}

function readyDayFor (map: string, x: number, y: number): number
{
    const prefix = prefixFor(map, x, y);
    let ready = 1;
    for (const flag of social.snapshot().flags)
    {
        if (!flag.startsWith(prefix)) { continue; }
        const n = Number(flag.slice(prefix.length));
        if (Number.isFinite(n) && n > ready) { ready = n; }
    }
    return ready;
}

export const fruitTrees = {
    onMap (map: string): readonly FruitTreeSpot[]
    {
        return FRUIT_TREES[map] ?? [];
    },

    at (map: string, x: number, y: number): FruitTreeSpot | null
    {
        return (FRUIT_TREES[map] ?? []).find(t => t.x === x && t.y === y) ?? null;
    },

    isRipe (map: string, x: number, y: number, day: number): boolean
    {
        return day >= readyDayFor(map, x, y);
    },

    daysLeft (map: string, x: number, y: number, day: number): number
    {
        return Math.max(0, readyDayFor(map, x, y) - day);
    },

    pick (map: string, x: number, y: number, day: number): FruitKind | null
    {
        const tree = this.at(map, x, y);
        if (!tree || !this.isRipe(map, x, y, day)) { return null; }
        social.setFlag(`${prefixFor(map, x, y)}${day + FRUIT_REGROW_DAYS}`);
        listeners.forEach(fn => fn(map, x, y));
        return tree.kind;
    },

    subscribe (listener: Listener): () => void
    {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
    },
};
