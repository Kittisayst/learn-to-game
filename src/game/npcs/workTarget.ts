// Pure work-target selection for NPCs with active professions (no Phaser).
// Finds nearby trees for lumberjacks, garden flowers for farmers, cauldrons for herbalists,
// and bookshelves for librarians so villagers physically walk up to real props to do their jobs.
import type { NpcActivity, Stop } from './npcs.ts';

export type Dir4 = 'up' | 'down' | 'left' | 'right';

export interface WorkMapView
{
    cols: number;
    rows: number;
    isBlocked: (x: number, y: number) => boolean;
    groundAt?: (x: number, y: number) => string | null;
    objectAt: (x: number, y: number) => string | null;
    bookshelfAt: (x: number, y: number) => boolean;
    isWarpNear: (x: number, y: number) => boolean;
}

export interface WorkSpot
{
    x: number;
    y: number;
    facing: Dir4;
    /** Optional world tile being worked on (tree trunk, garden flower, cauldron, bookshelf). */
    prop?: { x: number; y: number };
}

const DIRS: readonly { dx: number; dy: number; face: Dir4 }[] = [
    { dx: 0,  dy: 1,  face: 'up' },
    { dx: 0,  dy: -1, face: 'down' },
    { dx: 1,  dy: 0,  face: 'left' },
    { dx: -1, dy: 0,  face: 'right' },
];

/** Pick a nearby work tile matching `activity` around `home`, avoiding `from` when alternatives exist. */
export function pickWorkSpot (
    activity: NpcActivity,
    home: Stop,
    from: { x: number; y: number },
    view: WorkMapView,
    rand: () => number = Math.random
): WorkSpot | null
{
    if (activity === 'idle') { return null; }

    const ORE_NODES = new Set(['copper_node', 'iron_node', 'gold_node', 'coal_node', 'quartz_node', 'geode_node']);

    const matchesProp = (tx: number, ty: number): boolean =>
    {
        const obj = view.objectAt(tx, ty);
        if (activity === 'chop') { return obj === 'tree_trunk'; }
        if (activity === 'saw') { return obj === 'sawhorse'; }
        if (activity === 'butcher') { return obj === 'tanning_rack'; }
        if (activity === 'forge') { return obj === 'anvil'; }
        if (activity === 'farm') { return view.groundAt?.(tx, ty) === 'dirt' || obj === 'flowers'; }
        if (activity === 'forage')
        {
            return obj === 'cauldron' || obj === 'flowers' || obj === 'tall_grass';
        }
        if (activity === 'mine') { return obj !== null && ORE_NODES.has(obj); }
        if (activity === 'read') { return view.bookshelfAt(tx, ty); }
        return false;
    };

    const radius = activity === 'chop' || activity === 'forage' || activity === 'mine' ? 7 : 5;
    const spots: WorkSpot[] = [];

    for (let dy = -radius; dy <= radius; dy++)
    {
        for (let dx = -radius; dx <= radius; dx++)
        {
            const px = home.x + dx;
            const py = home.y + dy;
            if (px < 1 || py < 1 || px >= view.cols - 1 || py >= view.rows - 1) { continue; }
            if (!matchesProp(px, py)) { continue; }

            // For bookshelves, sawhorse and anvil, stand in front (south, facing up) when clear; for tanning rack, stand west or south.
            const dirs = activity === 'read' || activity === 'saw' || activity === 'forge'
                ? [DIRS[0], DIRS[2], DIRS[3]]
                : activity === 'butcher'
                    ? [DIRS[3], DIRS[0]]
                    : DIRS;
            for (const d of dirs)
            {
                const sx = px + d.dx;
                const sy = py + d.dy;
                if (sx < 1 || sy < 1 || sx >= view.cols - 1 || sy >= view.rows - 1) { continue; }
                if (view.isBlocked(sx, sy) || view.isWarpNear(sx, sy)) { continue; }
                spots.push({ x: sx, y: sy, facing: d.face, prop: { x: px, y: py } });
                if (activity === 'saw' || activity === 'butcher' || activity === 'forge') { break; }
            }
        }
    }

    if (spots.length === 0) { return null; }

    const fresh = spots.filter(s => s.x !== from.x || s.y !== from.y);
    const pool = fresh.length > 0 ? fresh : spots;
    return pool[Math.floor(rand() * pool.length)];
}
