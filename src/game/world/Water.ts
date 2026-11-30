// Everything that makes ponds look like water: banks, a darker deep middle, plants and moving ripples.
// Static banks, reeds, and deep water tiles are batched into Blitters + 1 Graphics object.
import type { GameObjects, Scene, Tilemaps } from 'phaser';
import { TextureKey, TILE_SIZE } from '../config';
import type { ParsedMap } from './MapData';
import { shorePieces } from './shore';
import { TILE_INDEX, TILES } from './tiles';

const FRAMES = ['water', 'water_2', 'water_3', 'water_4'].map(name => TILE_INDEX[name]);
const FRAME_MS = 1400; // per ripple frame: higher = calmer water
const DEPTH = { deep: 0.2, banks: 0.3, plants: 0.4 };

export class Water
{
    private readonly cells: { tile: Tilemaps.Tile; offset: number }[] = [];
    private frame = -1;

    constructor (scene: Scene, data: ParsedMap, ground: Tilemaps.TilemapLayer)
    {
        // The coastal Beach map uses its own animated ocean waves & white surf shoreline (BeachScenery.ts).
        if (data.name === 'beach') { return; }

        const isWater = (x: number, y: number): boolean =>
            y < 0 || x < 0 || y >= data.rows || x >= data.cols || TILES[data.ground[y][x]].water === true;

        let bankBlitter: GameObjects.Blitter | null = null;
        let reedBlitter: GameObjects.Blitter | null = null;
        let deepGfx: GameObjects.Graphics | null = null;

        for (let y = 0; y < data.rows; y++)
        {
            for (let x = 0; x < data.cols; x++)
            {
                if (data.ground[y][x] < 0 || !TILES[data.ground[y][x]].water) { continue; }

                // Neighbors run in patches of phase, so the ripples don't blink in unison.
                this.cells.push({ tile: ground.getTileAt(x, y), offset: (x * 3 + y * 5) % FRAMES.length });

                const left = x * TILE_SIZE;
                const top = y * TILE_SIZE;
                const pieces = shorePieces((dx, dy) => !isWater(x + dx, y + dy));
                if (pieces.length > 0)
                {
                    if (!bankBlitter) { bankBlitter = scene.add.blitter(0, 0, TextureKey.Water).setDepth(DEPTH.banks); }
                    for (const piece of pieces) { bankBlitter.create(left, top, piece); }

                    if ((((x * 37 + y * 91) ^ (x * y)) % 9) === 0)
                    {
                        if (!reedBlitter) { reedBlitter = scene.add.blitter(0, 0, TextureKey.Water).setDepth(DEPTH.plants); }
                        reedBlitter.create(left, top, 'reeds');
                    }
                }
                else if (isDeep(isWater, x, y))
                {
                    if (!deepGfx) { deepGfx = scene.add.graphics().setDepth(DEPTH.deep).fillStyle(0x0b2a4a, 0.22); }
                    deepGfx.fillRect(left, top, TILE_SIZE, TILE_SIZE);
                }
                else if ((((x * 37 + y * 91) ^ (x * y)) % 7) === 0)
                {
                    const plant = scene.add.image(left, top, TextureKey.Water, 'lily').setOrigin(0).setDepth(DEPTH.plants);
                    scene.tweens.add({ targets: plant, y: top + 1, duration: 1800 + (x % 4) * 250, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
                }
            }
        }
    }

    update (time: number)
    {
        const frame = Math.floor(time / FRAME_MS) % FRAMES.length;
        if (frame === this.frame) { return; }
        this.frame = frame;

        // Only the picture changes: the tile keeps its collision.
        for (const { tile, offset } of this.cells) { tile.index = FRAMES[(frame + offset) % FRAMES.length]; }
    }
}

/** Water two tiles out in every direction. */
function isDeep (isWater: (x: number, y: number) => boolean, x: number, y: number): boolean
{
    for (let dy = -1; dy <= 1; dy++)
    {
        for (let dx = -1; dx <= 1; dx++)
        {
            if (!isWater(x + dx, y + dy) || !isWater(x + 2 * dx, y + 2 * dy)) { return false; }
        }
    }
    return true;
}
