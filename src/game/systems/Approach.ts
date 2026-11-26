// Walking up to a tile in order to act on it. Pure (no Phaser) so it can be tested under Node.
import { findPath, type Grid, type TilePoint } from './Pathfinder.ts';

/** True if `tile` is within `reach` tiles of `from` (diagonals count; the own tile counts too). */
export function isWithinReach (from: TilePoint, tile: TilePoint, reach: number): boolean
{
    return Math.max(Math.abs(tile.x - from.x), Math.abs(tile.y - from.y)) <= reach;
}

/** Straight neighbors first so the player ends up squarely facing the tile; diagonals as a fallback. */
const SIDES = [[0, 1], [-1, 0], [1, 0], [0, -1]];
const CORNERS = [[-1, 1], [1, 1], [-1, -1], [1, -1]];

/**
 * Path from `start` to the closest tile next to `target`. `target` itself may be solid.
 * Returns [start] if already next to it, or null if it can't be approached.
 */
export function findApproach (grid: Grid, start: TilePoint, target: TilePoint): TilePoint[] | null
{
    if (isWithinReach(start, target, 1)) { return [start]; }

    for (const offsets of [SIDES, CORNERS])
    {
        let best: TilePoint[] | null = null;
        let bestLength = Infinity;

        for (const [dx, dy] of offsets)
        {
            const stand = { x: target.x + dx, y: target.y + dy };
            if (grid.isBlocked(stand.x, stand.y)) { continue; }

            const path = findPath(grid, start, stand);
            if (!path) { continue; }

            const length = pathLength(path);
            if (length < bestLength) { best = path; bestLength = length; }
        }

        if (best) { return best; }
    }

    return null;
}

/**
 * Shortest path from `start` to somewhere within `range` tiles of `target`, to cast a line from.
 * Returns [start] if already in range, or null if there is no such spot.
 */
export function findCastSpot (grid: Grid, start: TilePoint, target: TilePoint, range: number): TilePoint[] | null
{
    if (isWithinReach(start, target, range)) { return [start]; }

    let best: TilePoint[] | null = null;
    for (let y = target.y - range; y <= target.y + range; y++)
    {
        for (let x = target.x - range; x <= target.x + range; x++)
        {
            if (grid.isBlocked(x, y)) { continue; }

            const path = findPath(grid, start, { x, y });
            if (path && (!best || pathLength(path) < pathLength(best))) { best = path; }
        }
    }
    return best;
}

function pathLength (path: TilePoint[]): number
{
    let total = 0;
    for (let i = 1; i < path.length; i++)
    {
        total += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
    }
    return total;
}
