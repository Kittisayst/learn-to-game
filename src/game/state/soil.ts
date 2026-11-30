// Farm soil and crops, per map. Kept apart from the map files (maps stay static data), so it survives
// scene restarts (warps) and can later be saved/loaded as is. Pure: no Phaser.
import { CROPS } from '../items/crops.ts';

export type SoilState = 'tilled' | 'watered';

export interface Crop
{
    id: string;
    /** Watered nights so far (capped at the crop's growDays). */
    days: number;
}

export interface SoilCell
{
    x: number;
    y: number;
    state: SoilState;
    crop: Crop | null;
}

/** Called once per changed tile; read the new value with `soil.at`. */
type Listener = (map: string, x: number, y: number) => void;

const farms = new Map<string, Map<string, SoilCell>>();
const listeners = new Set<Listener>();

function emit (map: string, x: number, y: number)
{
    listeners.forEach(listener => listener(map, x, y));
}

function find (map: string, x: number, y: number): SoilCell | undefined
{
    return farms.get(map)?.get(`${x},${y}`);
}

export const soil = {
    /** The tilled tile at x,y, or null for untouched ground. */
    at (map: string, x: number, y: number): Readonly<SoilCell> | null
    {
        return find(map, x, y) ?? null;
    },

    /** All tilled tiles of a map. */
    cells (map: string): readonly Readonly<SoilCell>[]
    {
        return [...(farms.get(map)?.values() ?? [])];
    },

    till (map: string, x: number, y: number)
    {
        if (find(map, x, y)) { return; }

        let cells = farms.get(map);
        if (!cells) { farms.set(map, cells = new Map()); }

        cells.set(`${x},${y}`, { x, y, state: 'tilled', crop: null });
        emit(map, x, y);
    },

    water (map: string, x: number, y: number)
    {
        const cell = find(map, x, y);
        if (!cell) { return; }

        cell.state = 'watered';
        emit(map, x, y);
    },

    plant (map: string, x: number, y: number, cropId: string)
    {
        const cell = find(map, x, y);
        if (!cell || cell.crop) { return; }

        cell.crop = { id: cropId, days: 0 };
        emit(map, x, y);
    },

    /** Remove the crop, keep the tilled soil. */
    removeCrop (map: string, x: number, y: number)
    {
        const cell = find(map, x, y);
        if (!cell?.crop) { return; }

        cell.crop = null;
        emit(map, x, y);
    },

    /** Back to untouched ground (crop included). */
    clear (map: string, x: number, y: number)
    {
        if (farms.get(map)?.delete(`${x},${y}`)) { emit(map, x, y); }
    },

    /** True for climate-controlled indoor growing rooms (Greenhouse: crops grow year-round even in Winter). */
    isProtected (map: string): boolean
    {
        return map === 'greenhouse';
    },

    /** Overnight: watered crops grow a day, then all soil dries out. Greenhouse soil stays warm in Winter! */
    newDay ()
    {
        farms.forEach((cells, map) => cells.forEach(cell =>
        {
            if (cell.state !== 'watered') { return; }

            if (cell.crop) { cell.crop.days = Math.min(cell.crop.days + 1, CROPS[cell.crop.id].growDays); }
            cell.state = 'tilled';
            emit(map, cell.x, cell.y);
        }));
    },

    waterAll ()
    {
        farms.forEach((cells, map) => cells.forEach(cell => this.water(map, cell.x, cell.y)));
    },

    /** Remove all tilled soil on every map. */
    clearAll ()
    {
        farms.forEach((cells, map) => cells.forEach(cell => this.clear(map, cell.x, cell.y)));
    },

    /** Copy of every farm, for saving. */
    snapshot (): Record<string, SoilCell[]>
    {
        return Object.fromEntries([...farms].map(([map, cells]) =>
            [map, [...cells.values()].map(c => ({ ...c, crop: c.crop && { ...c.crop } }))]));
    },

    /** Replace everything (loading a save). Listeners are not told: restart the scene afterwards. */
    restore (saved: Record<string, SoilCell[]>)
    {
        farms.clear();
        for (const [map, cells] of Object.entries(saved))
        {
            farms.set(map, new Map(cells.map(c => [`${c.x},${c.y}`, { ...c, crop: c.crop && { ...c.crop } }])));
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
