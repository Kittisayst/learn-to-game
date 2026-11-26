// Damage to, and removal of, the gatherable things on each map (trees, rocks, ...). Maps stay static:
// this only records which spots were hit or are currently empty. Pure: no Phaser.

export interface Spot
{
    x: number;
    y: number;
    /** Swings taken so far. */
    hits: number;
    /** Set once it's gone: the day it grows back. */
    regrowDay: number | null;
}

/** Called when a spot is removed or grows back; read the new value with `nature.isGone`. */
type Listener = (map: string, x: number, y: number) => void;

const maps = new Map<string, Map<string, Spot>>();
const listeners = new Set<Listener>();

function emit (map: string, x: number, y: number)
{
    listeners.forEach(listener => listener(map, x, y));
}

function spotsOf (map: string): Map<string, Spot>
{
    let spots = maps.get(map);
    if (!spots) { maps.set(map, spots = new Map()); }
    return spots;
}

export const nature = {
    isGone (map: string, x: number, y: number): boolean
    {
        const spot = maps.get(map)?.get(`${x},${y}`);
        return !!spot && spot.regrowDay !== null;
    },

    hitsAt (map: string, x: number, y: number): number
    {
        return maps.get(map)?.get(`${x},${y}`)?.hits ?? 0;
    },

    /** Every spot of a map that is currently empty. */
    gone (map: string): readonly Readonly<Spot>[]
    {
        return [...(maps.get(map)?.values() ?? [])].filter(spot => spot.regrowDay !== null);
    },

    /** One swing. Returns true if that was the last one and the thing is now gone. */
    hit (map: string, x: number, y: number, needed: number, regrowDay: number): boolean
    {
        const spots = spotsOf(map);
        const key = `${x},${y}`;
        const spot = spots.get(key) ?? { x, y, hits: 0, regrowDay: null };
        if (spot.regrowDay !== null) { return false; }

        spot.hits++;
        spots.set(key, spot);
        if (spot.hits < needed) { return false; }

        spot.regrowDay = regrowDay;
        emit(map, x, y);
        return true;
    },

    /** A new day: whatever is due grows back, unless `occupied` says something is in the way. */
    newDay (today: number, occupied: (map: string, x: number, y: number) => boolean)
    {
        maps.forEach((spots, map) => spots.forEach((spot, key) =>
        {
            if (spot.regrowDay === null || spot.regrowDay > today || occupied(map, spot.x, spot.y)) { return; }

            spots.delete(key);
            emit(map, spot.x, spot.y);
        }));
    },

    /** Debug / new game: everything stands again. */
    regrowAll ()
    {
        maps.forEach((spots, map) => spots.forEach((spot, key) =>
        {
            spots.delete(key);
            emit(map, spot.x, spot.y);
        }));
    },

    snapshot (): Record<string, Spot[]>
    {
        return Object.fromEntries([...maps].map(([map, spots]) => [map, [...spots.values()].map(s => ({ ...s }))]));
    },

    /** Replace everything (loading a save). Listeners are not told: restart the scene afterwards. */
    restore (saved: Record<string, Spot[]>)
    {
        maps.clear();
        for (const [map, spots] of Object.entries(saved))
        {
            maps.set(map, new Map(spots.map(s => [`${s.x},${s.y}`, { ...s }])));
        }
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
