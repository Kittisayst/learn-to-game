// Softens where grass meets bare ground: grass spills over the edge of dirt, path and sand tiles.
// Batched into a single Phaser Blitter (1 display object instead of 1,500+ individual Images).
import type { Scene } from 'phaser';
import { TextureKey, TILE_SIZE } from '../config';
import type { ParsedMap } from './MapData';
import { shorePieces } from './shore';
import { TILE_INDEX } from './tiles';

/** Ground that grass grows over. */
const BARE = new Set([TILE_INDEX.dirt, TILE_INDEX.path, TILE_INDEX.sand]);
/** Over the ground, under tilled soil (0.5) and everything else. */
const DEPTH = 0.35;

export function createGrassEdges (scene: Scene, data: ParsedMap)
{
    const blitter = scene.add.blitter(0, 0, TextureKey.Edges).setDepth(DEPTH);

    data.ground.forEach((row, y) => row.forEach((id, x) =>
    {
        if (!BARE.has(id)) { return; }

        const pieces = shorePieces((dx, dy) => data.ground[y + dy]?.[x + dx] === TILE_INDEX.grass);
        for (const piece of pieces)
        {
            // Straight edges come in two shapes, mixed by position.
            const frame = piece.startsWith('edge_') && ((x * 5 + y * 3) % 7) % 2 ? `${piece}_b` : piece;
            blitter.create(x * TILE_SIZE, y * TILE_SIZE, frame);
        }
    }));
}
