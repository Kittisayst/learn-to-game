// Draws fences and gates (art/fences.px.js) over their tiles, which only block. Each fence picks its frame
// from the neighbours it joins, so a run turns corners and meets gates by itself.
import type { GameObjects, Scene } from 'phaser';
import { TextureKey, TILE_SIZE } from '../config';
import { actorDepth } from '../entities/Player';

/** Tile name -> art kind. `fence_post` is the old north-south tile; the joins now come from neighbours. */
const KIND: Record<string, string> = {
    fence: 'wood',
    fence_post: 'wood',
    fence_hard: 'hard',
    fence_stone: 'stone',
    fence_iron: 'iron',
};

export const isGate = (tile: string | null): boolean => tile === 'gate' || tile === 'gate_open';
export const isFenceOrGate = (tile: string | null): boolean => isGate(tile) || (tile !== null && tile in KIND);

export class Fences
{
    private readonly sprites = new Map<string, GameObjects.Image>();

    /** `tileAt` is what stands on a tile now (null when nothing, or off the map). */
    constructor (private readonly scene: Scene, private readonly tileAt: (x: number, y: number) => string | null) {}

    /** Redraw one tile and the four beside it, whose joins may have changed. */
    refresh (x: number, y: number)
    {
        for (const [dx, dy] of [[0, 0], [0, -1], [1, 0], [0, 1], [-1, 0]]) { this.draw(x + dx, y + dy); }
    }

    draw (x: number, y: number)
    {
        const key = `${x},${y}`;
        const tile = this.tileAt(x, y);

        if (!isFenceOrGate(tile))
        {
            this.sprites.get(key)?.destroy();
            this.sprites.delete(key);
            return;
        }

        const joins = (dx: number, dy: number) => isFenceOrGate(this.tileAt(x + dx, y + dy));
        let frame: string;
        if (isGate(tile))
        {
            const across = joins(-1, 0) || joins(1, 0) || !(joins(0, -1) || joins(0, 1));
            frame = `gate_${across ? 'h' : 'v'}_${tile === 'gate' ? 'closed' : 'open'}`;
        }
        else
        {
            const mask = (joins(0, -1) ? 1 : 0) | (joins(1, 0) ? 2 : 0) | (joins(0, 1) ? 4 : 0) | (joins(-1, 0) ? 8 : 0);
            frame = `${KIND[tile!]}_${mask}`;
        }

        let sprite = this.sprites.get(key);
        if (!sprite)
        {
            const foot = (y + 1) * TILE_SIZE;
            // Sorted a little above the tile's foot: someone just south of it stands in front.
            sprite = this.scene.add.image((x + 0.5) * TILE_SIZE, foot, TextureKey.Fences, frame)
                .setOrigin(0.5, 1)
                .setDepth(actorDepth(foot - 6));
            this.sprites.set(key, sprite);
        }
        sprite.setFrame(frame);
    }
}
