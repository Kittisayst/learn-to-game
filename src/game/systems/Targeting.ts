// Which tile does a tool act on? Pure functions (no Phaser) so they're easy to test under Node.

export type Facing = 'up' | 'down' | 'left' | 'right';
export type Facing8 = Facing | 'down_left' | 'down_right' | 'up_left' | 'up_right';

const OCTANTS: readonly Facing8[] = ['right', 'down_right', 'down', 'down_left', 'left', 'up_left', 'up', 'up_right'];

export const FACING_VECTORS: Record<Facing, { x: number; y: number }> = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 },
};

/**
 * Nearest of the 8 compass directions for a vector. A zero vector keeps `fallback`.
 */
export function facing8FromVector (dx: number, dy: number, fallback: Facing8): Facing8
{
    if (dx === 0 && dy === 0) { return fallback; }

    const octant = ((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8;
    return OCTANTS[octant];
}

/**
 * Dominant axis of a vector. A zero vector keeps `fallback`. On an exact diagonal, keep `fallback` only if it
 * points toward the vector's vertical side; otherwise turn left/right, so we never face away from the target.
 */
export function facingFromVector (dx: number, dy: number, fallback: Facing): Facing
{
    const ax = Math.abs(dx);
    const ay = Math.abs(dy);

    if (ax === 0 && ay === 0) { return fallback; }

    const horizontal: Facing = dx > 0 ? 'right' : 'left';
    const vertical: Facing = dy > 0 ? 'down' : 'up';

    if (ax === ay) { return fallback === vertical ? vertical : horizontal; }
    return ax > ay ? horizontal : vertical;
}

export interface TilePos
{
    x: number;
    y: number;
}

export interface Target
{
    tx: number;
    ty: number;
    /** 'mouse' = the hovered tile, 'facing' = the tile in front of the player. */
    source: 'mouse' | 'facing';
    /** Direction the player should face to act on it. */
    facing: Facing;
}

export interface TargetInput
{
    player: TilePos;
    facing: Facing;
    /** Tile under the mouse, or null if the pointer is outside the game. */
    hover: TilePos | null;
    reach: number;
    cols: number;
    rows: number;
}

/**
 * Stardew-style targeting: the hovered tile if it is within reach (the player's own tile included),
 * otherwise the tile the player is facing. Returns null when nothing valid is in front (map edge).
 */
export function pickTarget (input: TargetInput): Target | null
{
    const { player, facing, hover, reach, cols, rows } = input;
    const inBounds = (x: number, y: number) => x >= 0 && y >= 0 && x < cols && y < rows;

    if (hover && inBounds(hover.x, hover.y))
    {
        const dx = hover.x - player.x;
        const dy = hover.y - player.y;
        const distance = Math.max(Math.abs(dx), Math.abs(dy));

        if (distance <= reach)
        {
            return { tx: hover.x, ty: hover.y, source: 'mouse', facing: facingFromVector(dx, dy, facing) };
        }
    }

    const v = FACING_VECTORS[facing];
    const tx = player.x + v.x;
    const ty = player.y + v.y;
    return inBounds(tx, ty) ? { tx, ty, source: 'facing', facing } : null;
}
