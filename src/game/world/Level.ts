import { Math as PMath, Scene, Tilemaps } from 'phaser';
import { Tile, TextureKey, TILE_SIZE } from '../config';
import type { Grid, TilePoint } from '../systems/Pathfinder';

/**
 * ASCII level format:
 *   #  wall      .  floor      P  player spawn (floor)
 * All rows must be the same length.
 */
export const LEVEL_1: string[] = [
    '########################################',
    '#......................................#',
    '#..P...................................#',
    '#......................................#',
    '#.......#######..........####..........#',
    '#.......#.....#..........#..#..........#',
    '#.......#.....#..........#..#..........#',
    '#.......###.###..........##.#..........#',
    '#......................................#',
    '#......................................#',
    '#..........##..................##......#',
    '#..........##..................##......#',
    '#......................................#',
    '#...######.............................#',
    '#...#....#.................########....#',
    '#...#....#.................#......#....#',
    '#...#....#.................#......#....#',
    '#...##..##.................###..###....#',
    '#......................................#',
    '#......................................#',
    '#............####......................#',
    '#............####......................#',
    '#......................................#',
    '########################################',
];

export class Level implements Grid
{
    readonly layer: Tilemaps.TilemapLayer;
    readonly spawn: PMath.Vector2;
    readonly widthPx: number;
    readonly heightPx: number;
    readonly cols: number;
    readonly rows: number;
    private readonly solid: boolean[][];

    constructor (scene: Scene, rows: string[])
    {
        let spawn = new PMath.Vector2(TILE_SIZE * 1.5, TILE_SIZE * 1.5);

        const data = rows.map((row, ty) =>
            [...row].map((ch, tx) =>
            {
                if (ch === 'P')
                {
                    spawn = new PMath.Vector2((tx + 0.5) * TILE_SIZE, (ty + 0.5) * TILE_SIZE);
                }
                return ch === '#' ? Tile.Wall : Tile.Floor;
            })
        );

        const map = scene.make.tilemap({ data, tileWidth: TILE_SIZE, tileHeight: TILE_SIZE });
        const tileset = map.addTilesetImage(TextureKey.Tiles, TextureKey.Tiles, TILE_SIZE, TILE_SIZE, 0, 0);
        if (!tileset) { throw new Error('Failed to create tileset'); }

        const layer = map.createLayer(0, tileset, 0, 0);
        if (!(layer instanceof Tilemaps.TilemapLayer)) { throw new Error('Failed to create tile layer'); }

        layer.setCollision(Tile.Wall);

        this.layer = layer;
        this.spawn = spawn;
        this.widthPx = map.widthInPixels;
        this.heightPx = map.heightInPixels;
        this.cols = map.width;
        this.rows = map.height;
        this.solid = data.map(row => row.map(tile => tile === Tile.Wall));
    }

    /** Out-of-bounds counts as solid. */
    isBlocked (tx: number, ty: number): boolean
    {
        if (tx < 0 || ty < 0 || tx >= this.cols || ty >= this.rows) { return true; }
        return this.solid[ty][tx];
    }

    worldToTile (x: number, y: number): TilePoint
    {
        return { x: Math.floor(x / TILE_SIZE), y: Math.floor(y / TILE_SIZE) };
    }

    tileCenter (tx: number, ty: number): PMath.Vector2
    {
        return new PMath.Vector2((tx + 0.5) * TILE_SIZE, (ty + 0.5) * TILE_SIZE);
    }
}
