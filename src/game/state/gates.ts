// Which gates are shut. A gate that is part of a map stands open until shut; one the player puts down starts
// shut. Pure: no Phaser.

type Listener = (map: string, x: number, y: number) => void;

let shut = new Set<string>();
const listeners = new Set<Listener>();

const key = (map: string, x: number, y: number) => `${map}:${x},${y}`;

export const gates = {
    isShut (map: string, x: number, y: number): boolean
    {
        return shut.has(key(map, x, y));
    },

    set (map: string, x: number, y: number, closed: boolean)
    {
        if (closed === this.isShut(map, x, y)) { return; }

        if (closed) { shut.add(key(map, x, y)); }
        else { shut.delete(key(map, x, y)); }
        listeners.forEach(listener => listener(map, x, y));
    },

    snapshot (): string[]
    {
        return [...shut];
    },

    /** Replace everything (loading a save). Listeners are not told: restart the scene afterwards. */
    restore (saved: readonly string[])
    {
        shut = new Set(saved);
    },

    reset ()
    {
        this.restore([]);
    },

    subscribe (listener: Listener): () => void
    {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
    },
};
