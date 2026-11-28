// Things the player has put down on maps (chests, sprinklers, fences, campfires, paths). Pure: no Phaser.
import { CHEST_SIZE } from '../config.ts';
import { copyContainer, type Container } from './containers.ts';
import { soil } from './soil.ts';

export interface Placed
{
    x: number;
    y: number;
    /** Item id of what was placed. */
    item: string;
    /** Chests only. */
    contents?: Container;
    /** Campfires only: the game time the fire goes out (state/fire.ts). Absent = never lit. */
    fuelUntil?: number;
}

/** Called when something is put down or picked up; read the new value with `placed.at`. */
type Listener = (map: string, x: number, y: number) => void;

const maps = new Map<string, Map<string, Placed>>();
const listeners = new Set<Listener>();

function emit (map: string, x: number, y: number)
{
    listeners.forEach(listener => listener(map, x, y));
}

const copy = (p: Placed): Placed => ({ ...p, contents: p.contents && copyContainer(p.contents, CHEST_SIZE) });

export const placed = {
    at (map: string, x: number, y: number): Placed | null
    {
        return maps.get(map)?.get(`${x},${y}`) ?? null;
    },

    all (map: string): readonly Placed[]
    {
        return [...(maps.get(map)?.values() ?? [])];
    },

    add (map: string, x: number, y: number, item: string)
    {
        let things = maps.get(map);
        if (!things) { maps.set(map, things = new Map()); }
        if (things.has(`${x},${y}`)) { return; }

        things.set(`${x},${y}`, { x, y, item, ...(item === 'chest' ? { contents: copyContainer([], CHEST_SIZE) } : {}) });
        emit(map, x, y);
    },

    /** Set when a campfire will go out. */
    fuel (map: string, x: number, y: number, until: number)
    {
        const thing = maps.get(map)?.get(`${x},${y}`);
        if (thing?.item !== 'campfire') { return; }

        thing.fuelUntil = until;
        emit(map, x, y);
    },

    /** Shift something (with its contents) to an empty tile. Listeners are not told. */
    relocate (map: string, from: { x: number; y: number }, to: { x: number; y: number })
    {
        const things = maps.get(map);
        const thing = things?.get(`${from.x},${from.y}`);
        if (!things || !thing || things.has(`${to.x},${to.y}`)) { return; }

        things.delete(`${from.x},${from.y}`);
        things.set(`${to.x},${to.y}`, { ...thing, x: to.x, y: to.y });
    },

    remove (map: string, x: number, y: number)
    {
        if (maps.get(map)?.delete(`${x},${y}`)) { emit(map, x, y); }
    },

    /** Morning: every sprinkler waters the tilled soil around it (4 sides, or all 8 for a quality sprinkler). */
    water ()
    {
        const cross: readonly [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
        const ring: readonly [number, number][] = [
            [-1, -1], [0, -1], [1, -1],
            [-1, 0],           [1, 0],
            [-1, 1],  [0, 1],  [1, 1],
        ];
        maps.forEach((things, map) => things.forEach(thing =>
        {
            if (thing.item !== 'sprinkler' && thing.item !== 'quality_sprinkler') { return; }

            const offsets = thing.item === 'quality_sprinkler' ? ring : cross;
            for (const [dx, dy] of offsets)
            {
                soil.water(map, thing.x + dx, thing.y + dy);
            }
        }));
    },

    snapshot (): Record<string, Placed[]>
    {
        return Object.fromEntries([...maps].map(([map, things]) => [map, [...things.values()].map(copy)]));
    },

    /** Replace everything (loading a save). Listeners are not told: restart the scene afterwards. */
    restore (saved: Record<string, Placed[]>)
    {
        maps.clear();
        for (const [map, things] of Object.entries(saved))
        {
            maps.set(map, new Map(things.map(p => [`${p.x},${p.y}`, copy(p)])));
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
