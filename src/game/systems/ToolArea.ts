// Which tiles an upgraded hoe, watering can or scythe covers. Pure (no Phaser).
import { FACING_VECTORS, type Facing, type TilePos } from './Targeting.ts';

/** The effect each of these spreads over its area. */
export const AREA_EFFECT: Record<string, 'till' | 'water' | 'gather'> = {
    hoe: 'till',
    watering_can: 'water',
    scythe: 'gather',
};

/**
 * Level 0: the tile aimed at. Level 1: three in a row away from the player. Level 2: a 3x3 patch starting
 * there. The aimed tile comes first.
 */
export function toolArea (level: number, target: TilePos, facing: Facing): TilePos[]
{
    if (level <= 0) { return [target]; }

    const ahead = FACING_VECTORS[facing];
    const sides = level === 1 ? [0] : [0, -1, 1];

    return [0, 1, 2].flatMap(forward => sides.map(side => ({
        x: target.x + ahead.x * forward + Math.abs(ahead.y) * side,
        y: target.y + ahead.y * forward + Math.abs(ahead.x) * side,
    })));
}
