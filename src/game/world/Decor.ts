// Ground clutter: sticks, pebbles, mushrooms and tufts strewn over empty ground.
// Purely visual and fixed by position, so maps don't have to place it.
import type { GameObjects, Scene } from 'phaser';
import { TextureKey, TILE_SIZE } from '../config';
import type { ParsedMap } from './MapData';
import { TILE_INDEX } from './tiles';

/** Over the ground and its grass edges, under tilled soil. */
const DEPTH = 0.4;

/** [chance in 100, frames] per kind of ground. */
const CLUTTER: Record<number, [number, string[]]> = {
    [TILE_INDEX.grass]: [11, ['tuft_a', 'tuft_b', 'tuft_a', 'tuft_b', 'daisy', 'twig_a', 'twig_b', 'pebbles_a', 'mushroom']],
    [TILE_INDEX.path]: [7, ['pebbles_a', 'pebbles_b']],
    [TILE_INDEX.sand]: [6, ['pebbles_a', 'pebbles_b', 'twig_b']],
};

/** "x,y" -> the piece drawn there. */
export function createDecor (scene: Scene, data: ParsedMap): Map<string, GameObjects.Image>
{
    const pieces = new Map<string, GameObjects.Image>();

    data.ground.forEach((row, y) => row.forEach((id, x) =>
    {
        const clutter = CLUTTER[id];
        if (!clutter || data.objects[y][x] !== -1) { return; }
        if (data.warps.some(w => w.x === x && w.y === y)) { return; }

        const seed = (Math.imul(x + 11, 374761393) ^ Math.imul(y + 7, 668265263)) >>> 5;
        const [chance, frames] = clutter;
        if (seed % 100 >= chance) { return; }

        const piece = scene.add.image(x * TILE_SIZE, y * TILE_SIZE, TextureKey.Decor, frames[(seed >>> 8) % frames.length])
            .setOrigin(0)
            .setDepth(DEPTH);
        pieces.set(`${x},${y}`, piece);
    }));

    return pieces;
}
