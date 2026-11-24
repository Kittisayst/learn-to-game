import { Math as PMath, Scene, Tilemaps } from 'phaser';
import { TextureKey, TILE_SIZE } from '../config';
import type { Grid, TilePoint } from '../systems/Pathfinder';
import { tileInfoAt, type ParsedMap, type TileInfo, type WarpJson } from './MapData';
import { SOLID_TILE_INDICES } from './tiles';

/** Depths: ground < objects < (player = 10) < above. Debug overlays sit in between / on top. */
const DEPTH = { ground: 0, objects: 1, above: 30 } as const;

/** A parsed map turned into Phaser tilemap layers. Also acts as the pathfinding grid. */
export class Level implements Grid
{
    readonly name: string;
    readonly cols: number;
    readonly rows: number;
    readonly widthPx: number;
    readonly heightPx: number;
    readonly warps: WarpJson[];

    /** Layers the player collides with. */
    readonly solidLayers: Tilemaps.TilemapLayer[];

    private readonly data: ParsedMap;

    constructor (scene: Scene, data: ParsedMap)
    {
        this.data = data;
        this.name = data.name;
        this.cols = data.cols;
        this.rows = data.rows;
        this.widthPx = data.cols * TILE_SIZE;
        this.heightPx = data.rows * TILE_SIZE;
        this.warps = data.warps;

        const ground = this.createLayer(scene, data.ground, DEPTH.ground, true);
        const objects = this.createLayer(scene, data.objects, DEPTH.objects, true);
        this.createLayer(scene, data.above, DEPTH.above, false);

        this.solidLayers = [ground, objects];
    }

    /** Out-of-bounds counts as solid. */
    isBlocked (tx: number, ty: number): boolean
    {
        if (tx < 0 || ty < 0 || tx >= this.cols || ty >= this.rows) { return true; }
        return this.data.solid[ty][tx];
    }

    warpAt (tx: number, ty: number): WarpJson | undefined
    {
        return this.warps.find(w => w.x === tx && w.y === ty);
    }

    get spawnNames (): string[]
    {
        return Object.keys(this.data.spawns);
    }

    /** World position (tile center) of a named spawn; falls back to "default". */
    spawnPoint (name: string): PMath.Vector2
    {
        const s = this.data.spawns[name] ?? this.data.spawns.default;
        return this.tileCenter(s.x, s.y);
    }

    tileInfo (tx: number, ty: number): TileInfo | null
    {
        return tileInfoAt(this.data, tx, ty);
    }

    worldToTile (x: number, y: number): TilePoint
    {
        return { x: Math.floor(x / TILE_SIZE), y: Math.floor(y / TILE_SIZE) };
    }

    tileCenter (tx: number, ty: number): PMath.Vector2
    {
        return new PMath.Vector2((tx + 0.5) * TILE_SIZE, (ty + 0.5) * TILE_SIZE);
    }

    private createLayer (scene: Scene, ids: number[][], depth: number, collides: boolean): Tilemaps.TilemapLayer
    {
        const map = scene.make.tilemap({ data: ids, tileWidth: TILE_SIZE, tileHeight: TILE_SIZE });
        const tileset = map.addTilesetImage(TextureKey.Tiles, TextureKey.Tiles, TILE_SIZE, TILE_SIZE, 0, 0);
        if (!tileset) { throw new Error('Failed to create tileset'); }

        const layer = map.createLayer(0, tileset, 0, 0);
        if (!(layer instanceof Tilemaps.TilemapLayer)) { throw new Error('Failed to create tile layer'); }

        layer.setDepth(depth);
        if (collides) { layer.setCollision(SOLID_TILE_INDICES); }

        return layer;
    }
}
