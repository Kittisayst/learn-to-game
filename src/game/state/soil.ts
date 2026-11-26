// Farm soil state, per map. Kept apart from the map files (maps stay static data), so it survives
// scene restarts (warps) and can later be saved/loaded as is. Pure: no Phaser.

export type SoilState = 'tilled' | 'watered';
export type SoilChange = 'till' | 'water' | 'clear';

interface SoilCell
{
    x: number;
    y: number;
    state: SoilState;
}

/** Called once per changed tile; read the new state with `soil.stateAt`. */
type Listener = (map: string, x: number, y: number) => void;

const farms = new Map<string, Map<string, SoilCell>>();
const listeners = new Set<Listener>();

function cellsOf (map: string): Map<string, SoilCell>
{
    let cells = farms.get(map);
    if (!cells) { farms.set(map, cells = new Map()); }
    return cells;
}

function emit (map: string, x: number, y: number)
{
    listeners.forEach(listener => listener(map, x, y));
}

export const soil = {
    stateAt (map: string, x: number, y: number): SoilState | null
    {
        return farms.get(map)?.get(`${x},${y}`)?.state ?? null;
    },

    /** All tilled tiles of a map. */
    cells (map: string): readonly Readonly<SoilCell>[]
    {
        return [...(farms.get(map)?.values() ?? [])];
    },

    apply (map: string, x: number, y: number, change: SoilChange)
    {
        const cells = cellsOf(map);
        const key = `${x},${y}`;

        if (change === 'clear') { cells.delete(key); }
        else { cells.set(key, { x, y, state: change === 'water' ? 'watered' : 'tilled' }); }

        emit(map, x, y);
    },

    /** A new day: watered soil dries out (stays tilled). */
    dryAll ()
    {
        farms.forEach((cells, map) => cells.forEach(cell =>
        {
            if (cell.state !== 'watered') { return; }
            cell.state = 'tilled';
            emit(map, cell.x, cell.y);
        }));
    },

    /** Remove all tilled soil on every map. */
    clearAll ()
    {
        farms.forEach((cells, map) =>
        {
            const removed = [...cells.values()];
            cells.clear();
            removed.forEach(cell => emit(map, cell.x, cell.y));
        });
    },

    subscribe (listener: Listener): () => void
    {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
    },
};
