// Whoever is in the player's bed: the head on the pillow and the Zs rising from it. Getting in and out, and
// what a click does meanwhile, is the Game scene's business. Cosmetic only.
import { GameObjects, Scene } from 'phaser';
import { TextureKey, TILE_SIZE } from '../config';
import { actorDepth } from '../entities/Player';

/** The pillow's middle, from the top of the bed's picture. */
const PILLOW = 15;
/** Height of the bed's picture (art/furniture.px.js). */
const BED_HEIGHT = 48;

export class Bed
{
    private sleeper: GameObjects.Image | null = null;
    private readonly zs: GameObjects.Graphics;
    private head = { x: 0, y: 0 };

    /** `at`: the bed's footprint in tiles, or null on a map without one. */
    constructor (private readonly scene: Scene, private readonly at: { x: number; y: number; w: number; h: number } | null)
    {
        this.zs = scene.add.graphics();
        if (!at) { return; }

        const bottom = (at.y + at.h) * TILE_SIZE;
        this.head = { x: (at.x + at.w / 2) * TILE_SIZE, y: bottom - BED_HEIGHT + PILLOW };
        this.zs.setDepth(actorDepth(bottom) + 0.001);
    }

    get occupied (): boolean
    {
        return !!this.sleeper;
    }

    getIn ()
    {
        if (this.sleeper || !this.at) { return; }

        // just over the bed, which is sorted by a line half a tile above its foot
        const bed = actorDepth((this.at.y + this.at.h) * TILE_SIZE - TILE_SIZE / 2);
        this.sleeper = this.scene.add.image(this.head.x, this.head.y, TextureKey.Furniture, 'sleeper').setDepth(bed + 0.000001);
    }

    getUp ()
    {
        this.sleeper?.destroy();
        this.sleeper = null;
        this.zs.clear();
    }

    update (time: number)
    {
        if (!this.sleeper) { return; }

        const g = this.zs.clear();
        for (let i = 0; i < 3; i++)
        {
            // each Z drifts up and to the side, growing and fading
            const t = (time / 2100 + i / 3) % 1;
            const x = this.head.x + 5 + t * 9;
            const y = this.head.y - 4 - t * 16;
            const size = 2 + t * 2.5;
            g.lineStyle(1, 0xffffff, 1 - t).lineBetween(x, y, x + size, y)
                .lineBetween(x + size, y, x, y + size)
                .lineBetween(x, y + size, x + size, y + size);
        }
    }
}
