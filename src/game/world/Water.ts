// Everything that makes ponds look like water: banks, a darker deep middle, plants and moving ripples.
// Purely visual; which tiles are water (and block) comes from the map's ground layer.
import type { Scene, Tilemaps } from 'phaser';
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
        const isWater = (x: number, y: number): boolean =>
            y < 0 || x < 0 || y >= data.rows || x >= data.cols || TILES[data.ground[y][x]].water === true;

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
                pieces.forEach(piece => scene.add.image(left, top, TextureKey.Water, piece).setOrigin(0).setDepth(DEPTH.banks));

                if (pieces.length > 0) { this.addPlant(scene, left, top, x, y, 'reeds', 9); }
                else if (isDeep(isWater, x, y))
                {
                    scene.add.rectangle(left, top, TILE_SIZE, TILE_SIZE, 0x0b2a4a, 0.22).setOrigin(0).setDepth(DEPTH.deep);
                }
                else { this.addPlant(scene, left, top, x, y, 'lily', 7); }
            }
        }
    }

    /** A few spots (fixed by position) get a plant; lily pads bob. */
    private addPlant (scene: Scene, left: number, top: number, x: number, y: number, kind: 'reeds' | 'lily', every: number)
    {
        if (((x * 37 + y * 91) ^ (x * y)) % every !== 0) { return; }

        const plant = scene.add.image(left, top, TextureKey.Water, kind).setOrigin(0).setDepth(DEPTH.plants);
        if (kind === 'lily')
        {
            scene.tweens.add({ targets: plant, y: top + 1, duration: 1800 + (x % 4) * 250, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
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
