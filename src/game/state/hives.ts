// Which beehives have been robbed, and when: a hive fills again after a few days. The hives themselves are
// part of the maps. Pure: no Phaser.
import { HIVE_DAYS } from '../items/hazards.ts';

type Listener = () => void;

/** "map:x,y" -> the day its honey was taken. */
let taken: Record<string, number> = {};
const listeners = new Set<Listener>();

function emit ()
{
    listeners.forEach(listener => listener());
}

export const hives = {
    /** Is there honey in the hive on this tile today? */
    isRipe (map: string, x: number, y: number, today: number): boolean
    {
        const day = taken[`${map}:${x},${y}`];
        return day === undefined || today - day >= HIVE_DAYS;
    },

    take (map: string, x: number, y: number, today: number)
    {
        taken[`${map}:${x},${y}`] = today;
        emit();
    },

    snapshot (): Record<string, number>
    {
        return { ...taken };
    },

    restore (saved: Record<string, number>)
    {
        taken = { ...saved };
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
