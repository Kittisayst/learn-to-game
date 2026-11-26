// Where an idle villager ambles to next. Pure (no Phaser), so it can be tested under Node.
import { findPath, type Grid, type TilePoint } from '../systems/Pathfinder.ts';

export interface StrollInput
{
    grid: Grid;
    /** The schedule spot they stay around. */
    home: TilePoint;
    /** Where they are now (never counts as blocked). */
    from: TilePoint;
    /** How far from home, in tiles. 0 = stay put. */
    radius: number;
    /** Extra tiles not to stop on (doorways, the player). */
    avoid?: (x: number, y: number) => boolean;
    random?: () => number;
}

const TRIES = 6;

/**
 * A random nearby tile worth walking to, or null. Rejects spots that would need a long way round
 * (the other side of a fence).
 */
export function pickStroll ({ grid, home, from, radius, avoid, random = Math.random }: StrollInput): TilePoint | null
{
    const options: TilePoint[] = [];
    for (let y = home.y - radius; y <= home.y + radius; y++)
    {
        for (let x = home.x - radius; x <= home.x + radius; x++)
        {
            if ((x !== from.x || y !== from.y) && !grid.isBlocked(x, y) && !avoid?.(x, y)) { options.push({ x, y }); }
        }
    }

    const walkable: Grid = {
        cols: grid.cols,
        rows: grid.rows,
        isBlocked: (x, y) => !(x === from.x && y === from.y) && grid.isBlocked(x, y),
    };

    for (let i = 0; i < TRIES && options.length > 0; i++)
    {
        const [option] = options.splice(Math.floor(random() * options.length), 1);
        const path = findPath(walkable, from, option);
        if (path && path.length - 1 <= Math.max(2, radius * 2)) { return option; }
    }

    return null;
}
