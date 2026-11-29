// Autonomous living NPC farming (Mali's fenced Village Farm). Pure: no Phaser.
// Uses the real `soil` & `CROPS` store on the `village` map so crops genuinely grow overnight,
// visibly darken when watered, and persist in saves.
import { CROPS, isRipe } from '../items/crops.ts';
import { soil } from '../state/soil.ts';

export const MALI_PLOT = {
    map: 'village',
    x1: 17,
    y1: 22,
    x2: 26,
    y2: 24,
} as const;

export type FarmChoreKind = 'harvest' | 'plant' | 'water' | 'till';

export interface FarmChore
{
    kind: FarmChoreKind;
    /** Plot tile being worked on. */
    x: number;
    y: number;
    /** Crop id (for harvest or plant). */
    cropId?: string;
}

const MALI_CROPS = ['turnip', 'potato', 'tomato', 'pumpkin'] as const;

export function isMaliPlotTile (map: string, x: number, y: number): boolean
{
    return map === MALI_PLOT.map
        && x >= MALI_PLOT.x1 && x <= MALI_PLOT.x2
        && y >= MALI_PLOT.y1 && y <= MALI_PLOT.y2;
}

/** Pick a deterministic crop variety for a plot tile so rows look like a neat real farm. */
export function cropForPlotTile (x: number, y: number, cycle = 0): string
{
    const rowIdx = (y - MALI_PLOT.y1) + Math.floor((x - MALI_PLOT.x1) / 5) + cycle;
    return MALI_CROPS[((rowIdx % MALI_CROPS.length) + MALI_CROPS.length) % MALI_CROPS.length];
}

/**
 * Seed Mali's Village Farm on a brand-new game (or if empty) with mixed growth stages
 * (sprouts, growing plants, and a few ripe crops) so the farm looks alive from Day 1.
 */
export function seedMaliFarm ()
{
    const { map, x1, y1, x2, y2 } = MALI_PLOT;
    if (soil.cells(map).some(c => isMaliPlotTile(map, c.x, c.y))) { return; }

    const cells = [];
    for (let y: number = y1; y <= y2; y++)
    {
        for (let x: number = x1; x <= x2; x++)
        {
            // Leave a couple of untiled/empty tiles so Mali immediately has visible planting & tilling chores!
            if (x === x2 && y === y2) { continue; }
            const cropId = cropForPlotTile(x, y);
            const maxDays = CROPS[cropId].growDays;
            const mod = (x * 3 + y * 5) % 4;
            if (mod === 0)
            {
                cells.push({ x, y, state: 'tilled' as const, crop: null });
            }
            else
            {
                const days = mod === 3 ? maxDays : Math.min(maxDays - 1, mod);
                cells.push({ x, y, state: mod === 1 ? 'watered' as const : 'tilled' as const, crop: { id: cropId, days } });
            }
        }
    }

    const snap = soil.snapshot();
    snap[map] = [...(snap[map] ?? []), ...cells];
    soil.restore(snap);
}

/**
 * Smart-Object Priority chore picker for Mali's Village Farm:
 *   1. Harvest ripe crops
 *   2. Plant seeds on empty tilled soil
 *   3. Water dry tilled soil
 *   4. Till bare dirt
 * Prefers the closest matching tile to `from` so Mali works smoothly down a row.
 */
export function pickMaliChore (from: { x: number; y: number }): FarmChore | null
{
    const { map, x1, y1, x2, y2 } = MALI_PLOT;
    const buckets: Record<FarmChoreKind, FarmChore[]> = {
        harvest: [],
        plant: [],
        water: [],
        till: [],
    };

    for (let y = y1; y <= y2; y++)
    {
        for (let x = x1; x <= x2; x++)
        {
            const cell = soil.at(map, x, y);
            if (!cell)
            {
                buckets.till.push({ kind: 'till', x, y });
            }
            else if (cell.crop && isRipe(cell.crop.id, cell.crop.days))
            {
                buckets.harvest.push({ kind: 'harvest', x, y, cropId: cell.crop.id });
            }
            else if (!cell.crop)
            {
                buckets.plant.push({ kind: 'plant', x, y, cropId: cropForPlotTile(x, y) });
            }
            else if (cell.state === 'tilled')
            {
                buckets.water.push({ kind: 'water', x, y, cropId: cell.crop.id });
            }
        }
    }

    const order: FarmChoreKind[] = ['harvest', 'plant', 'water', 'till'];
    for (const kind of order)
    {
        const list = buckets[kind];
        if (list.length === 0) { continue; }
        list.sort((a, b) =>
            (Math.abs(a.x - from.x) + Math.abs(a.y - from.y))
            - (Math.abs(b.x - from.x) + Math.abs(b.y - from.y)));
        return list[0];
    }
    return null;
}

/** Apply a farm chore to the live `soil` store (returns harvested/planted crop id if applicable). */
export function applyMaliChore (chore: FarmChore, cycle = 0): string | null
{
    const { map } = MALI_PLOT;
    switch (chore.kind)
    {
        case 'harvest':
        {
            const existing = soil.at(map, chore.x, chore.y)?.crop?.id ?? chore.cropId ?? 'turnip';
            soil.removeCrop(map, chore.x, chore.y);
            return existing;
        }
        case 'plant':
        {
            const cropId = chore.cropId ?? cropForPlotTile(chore.x, chore.y, cycle);
            soil.plant(map, chore.x, chore.y, cropId);
            return cropId;
        }
        case 'water':
            soil.water(map, chore.x, chore.y);
            return null;
        case 'till':
            soil.till(map, chore.x, chore.y);
            return null;
    }
}

/**
 * Called at day rollover (before `soil.newDay()`) so Mali's Village Farm stays alive even on days
 * the player doesn't visit Village: harvests a few ripe tiles, replants empty ones, and waters dry beds.
 */
export function tendMaliFarmOvernight (day: number)
{
    seedMaliFarm();
    const { map, x1, y1, x2, y2 } = MALI_PLOT;
    for (let y = y1; y <= y2; y++)
    {
        for (let x = x1; x <= x2; x++)
        {
            const cell = soil.at(map, x, y);
            if (!cell)
            {
                soil.till(map, x, y);
                soil.plant(map, x, y, cropForPlotTile(x, y, day));
                soil.water(map, x, y);
                continue;
            }
            if (cell.crop && isRipe(cell.crop.id, cell.crop.days))
            {
                // Leave ~half of ripe crops standing for the player to watch Mali harvest in the morning!
                if ((x + y + day) % 2 === 0)
                {
                    soil.removeCrop(map, x, y);
                    soil.plant(map, x, y, cropForPlotTile(x, y, day));
                }
            }
            else if (!cell.crop)
            {
                soil.plant(map, x, y, cropForPlotTile(x, y, day));
            }
            if (cell.state === 'tilled')
            {
                soil.water(map, x, y);
            }
        }
    }
}
