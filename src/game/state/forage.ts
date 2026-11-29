// Daily wild foraging across outdoor and cave biomes. Pure: no Phaser.
// Picked spots are remembered for the current day via `social` flags (persisted automatically in saves).
import { seasonalForageBonus, type SeasonId } from './seasons.ts';
import { social } from './social.ts';

export interface ForageSpot
{
    x: number;
    y: number;
    item: string;
}

interface BiomeEntry
{
    item: string;
    weight: number;
    rainBonus?: number;
}

export interface BiomeTable
{
    count: number;
    rainExtra?: number;
    entries: BiomeEntry[];
}

export const FORAGE_BIOMES: Record<string, BiomeTable> = {
    farm: {
        count: 3,
        entries: [
            { item: 'wild_herb', weight: 3 },
            { item: 'bird_egg',  weight: 2 },
        ],
    },
    forest: {
        count: 6,
        rainExtra: 2,
        entries: [
            { item: 'wild_herb',    weight: 4 },
            { item: 'red_mushroom', weight: 3, rainBonus: 4 },
            { item: 'bird_egg',     weight: 2 },
            { item: 'moonflower',   weight: 1, rainBonus: 1 },
        ],
    },
    village: {
        count: 3,
        entries: [
            { item: 'wild_herb', weight: 3 },
            { item: 'bird_egg',  weight: 2 },
        ],
    },
    mine: {
        count: 4,
        entries: [
            { item: 'glow_mushroom', weight: 1 },
        ],
    },
    mine_deep: {
        count: 4,
        entries: [
            { item: 'glow_mushroom', weight: 1 },
        ],
    },
    mine_abyss: {
        count: 4,
        entries: [
            { item: 'glow_mushroom', weight: 1 },
        ],
    },
    beach: {
        count: 6,
        rainExtra: 2,
        entries: [
            { item: 'seashell', weight: 5 },
            { item: 'coral',    weight: 3, rainBonus: 2 },
            { item: 'pearl',    weight: 1, rainBonus: 1 },
        ],
    },
};

function flagKey (map: string, day: number, x: number, y: number): string
{
    return `forage:${day}:${map}:${x},${y}`;
}

/** Deterministic 32-bit PRNG (Mulberry32) seeded from map name + day. */
function makeRng (map: string, day: number): () => number
{
    let h = 2166136261 ^ day;
    for (let i = 0; i < map.length; i++)
    {
        h = Math.imul(h ^ map.charCodeAt(i), 16777619);
    }
    let state = (h >>> 0) || 1;
    return () =>
    {
        state = (state + 0x6D2B79F5) >>> 0;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function pickWeighted (entries: BiomeEntry[], raining: boolean, season: SeasonId | undefined, roll: number): string
{
    const weights = entries.map(e =>
        e.weight
        + (raining ? (e.rainBonus ?? 0) : 0)
        + (season ? seasonalForageBonus(season, e.item) : 0));
    const total = weights.reduce((a, b) => a + b, 0);
    let acc = roll * total;
    for (let i = 0; i < entries.length; i++)
    {
        acc -= weights[i];
        if (acc <= 0) { return entries[i].item; }
    }
    return entries[entries.length - 1].item;
}

export const forage = {
    isPicked (map: string, day: number, x: number, y: number): boolean
    {
        return social.hasFlag(flagKey(map, day, x, y));
    },

    pick (map: string, day: number, x: number, y: number)
    {
        social.setFlag(flagKey(map, day, x, y));
    },

    /** Deterministic daily forage spots for `map` on `day`, excluding already-picked tiles. */
    spotsFor (map: string, day: number, raining: boolean, candidates: readonly { x: number; y: number }[], season?: SeasonId): ForageSpot[]
    {
        const table = FORAGE_BIOMES[map];
        if (!table || candidates.length === 0) { return []; }

        const rng = makeRng(map, day);
        const pool = [...candidates];
        const target = Math.min(pool.length, table.count + (raining ? (table.rainExtra ?? 0) : 0));
        const result: ForageSpot[] = [];

        for (let i = 0; i < target; i++)
        {
            const idx = Math.floor(rng() * pool.length);
            const [tile] = pool.splice(idx, 1);
            const item = pickWeighted(table.entries, raining, season, rng());
            if (!this.isPicked(map, day, tile.x, tile.y))
            {
                result.push({ x: tile.x, y: tile.y, item });
            }
        }
        return result;
    },
};
