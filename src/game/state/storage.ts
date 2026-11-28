// Contents of the storage boxes that are part of a map (the `storage_box` tile, e.g. beside the house).
// Chests the player puts down keep theirs in state/placed.ts. Pure: no Phaser.
import { CHEST_SIZE } from '../config.ts';
import { copyContainer, type Container } from './containers.ts';

/** "map:x,y" -> slots. */
let boxes = new Map<string, Container>();

export const storage = {
    /** The box at a tile (created empty on first use). The returned array is live. */
    at (map: string, x: number, y: number): Container
    {
        const key = `${map}:${x},${y}`;
        let box = boxes.get(key);
        if (!box) { boxes.set(key, box = copyContainer([], CHEST_SIZE)); }
        return box;
    },

    /** The box at a tile if one has been opened/stored there, without creating an empty entry. */
    peek (map: string, x: number, y: number): Container | null
    {
        return boxes.get(`${map}:${x},${y}`) ?? null;
    },

    snapshot (): Record<string, Container>
    {
        return Object.fromEntries([...boxes].map(([key, box]) => [key, copyContainer(box, CHEST_SIZE)]));
    },

    restore (saved: Record<string, Container>)
    {
        boxes = new Map(Object.entries(saved).map(([key, box]) => [key, copyContainer(box, CHEST_SIZE)]));
    },

    reset ()
    {
        this.restore({});
    },
};
