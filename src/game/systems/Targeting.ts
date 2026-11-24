// Which tile does a tool act on? Pure functions (no Phaser) so they're easy to test under Node.

export type Facing = 'up' | 'down' | 'left' | 'right';

export const FACING_VECTORS: Record<Facing, { x: number; y: number }> = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 },
};

/** Radians, matching Phaser's convention (0 = right, +y = down). */
export const FACING_ANGLES: Record<Facing, number> = {
    right: 0,
    down: Math.PI / 2,
    left: Math.PI,
    up: -Math.PI / 2,
};

/** Dominant axis of a vector. A tie (or a zero vector) keeps `fallback`. */
export function facingFromVector (dx: number, dy: number, fallback: Facing): Facing
{
    const ax = Math.abs(dx);
    const ay = Math.abs(dy);

    if (ax === ay) { return fallback; }
    if (ax > ay) { return dx > 0 ? 'right' : 'left'; }
    return dy > 0 ? 'down' : 'up';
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
 * Stardew-style targeting: the hovered tile if it is within reach (and not the player's own tile),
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

        if (distance > 0 && distance <= reach)
        {
            return { tx: hover.x, ty: hover.y, source: 'mouse', facing: facingFromVector(dx, dy, facing) };
        }
    }

    const v = FACING_VECTORS[facing];
    const tx = player.x + v.x;
    const ty = player.y + v.y;
    return inBounds(tx, ty) ? { tx, ty, source: 'facing', facing } : null;
}
