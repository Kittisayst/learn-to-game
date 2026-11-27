// Beehives: where they are now and which hold honey. A map has its natural ones; felling the tree gives the
// player the hive, to sell or to hang on another tree, and a natural one is built again after a while.
// Pure: no Phaser.
import { HIVE_DAYS, HIVE_RETURN_DAYS, SMOKE_TILES } from '../items/hazards.ts';
import { isBurning } from './fire.ts';
import { placed } from './placed.ts';

export interface HiveMoves
{
    /** "map:x,y" of a natural hive that was carried off -> the day. */
    gone: Record<string, number>;
    /** "map:x,y" of the hives the player has hung. */
    hung: string[];
}

type Listener = () => void;

/** "map:x,y" -> the day its honey was taken (or the hive was hung). */
let taken: Record<string, number> = {};
let gone: Record<string, number> = {};
let hung = new Set<string>();
const listeners = new Set<Listener>();

function emit ()
{
    listeners.forEach(listener => listener());
}

const keyOf = (map: string, x: number, y: number) => `${map}:${x},${y}`;

export const hives = {
    /** Is there honey in the hive on this tile today? */
    isRipe (map: string, x: number, y: number, today: number): boolean
    {
        const day = taken[keyOf(map, x, y)];
        return day === undefined || today - day >= HIVE_DAYS;
    },

    take (map: string, x: number, y: number, today: number)
    {
        taken[keyOf(map, x, y)] = today;
        emit();
    },

    /** Is there a hive on this tile? `natural`: the map puts one there. */
    isThere (map: string, x: number, y: number, natural: boolean, today: number): boolean
    {
        const key = keyOf(map, x, y);
        if (hung.has(key)) { return true; }

        const day = gone[key];
        return natural && (day === undefined || today - day >= HIVE_RETURN_DAYS);
    },

    /** The tiles of a map where the player has hung hives. */
    hungOn (map: string): { x: number; y: number }[]
    {
        return [...hung].filter(key => key.startsWith(`${map}:`)).map(key =>
        {
            const [x, y] = key.slice(map.length + 1).split(',').map(Number);
            return { x, y };
        });
    },

    /** Hang a hive on a tree. The bees need a few days before there is honey. */
    hang (map: string, x: number, y: number, today: number)
    {
        const key = keyOf(map, x, y);
        hung.add(key);
        taken[key] = today;
        emit();
    },

    /** The tree came down with its hive. */
    fell (map: string, x: number, y: number, natural: boolean, today: number)
    {
        const key = keyOf(map, x, y);
        hung.delete(key);
        delete taken[key];
        if (natural) { gone[key] = today; }
        emit();
    },

    /** Is smoke from a torch or a burning campfire near enough to keep the bees on this tile calm? */
    isSmoked (map: string, x: number, y: number): boolean
    {
        return placed.all(map).some(thing => Math.max(Math.abs(thing.x - x), Math.abs(thing.y - y)) <= SMOKE_TILES
            && (thing.item === 'torch' || (thing.item === 'campfire' && isBurning(thing.fuelUntil))));
    },

    /** Honey days, as saved. */
    snapshot (): Record<string, number>
    {
        return { ...taken };
    },

    snapshotMoves (): HiveMoves
    {
        return { gone: { ...gone }, hung: [...hung] };
    },

    restore (saved: Record<string, number>, moves: HiveMoves = { gone: {}, hung: [] })
    {
        taken = { ...saved };
        gone = { ...moves.gone };
        hung = new Set(moves.hung);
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
