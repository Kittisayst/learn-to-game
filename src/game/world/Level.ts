import { Math as PMath, Scene, Tilemaps } from 'phaser';
import { TextureKey, TILE_SIZE } from '../config';
import { cropTile } from '../items/crops';
import type { SoilCell } from '../state/soil';
import type { Grid, TilePoint } from '../systems/Pathfinder';
import { tileInfoAt, type ParsedMap, type TileInfo, type WarpJson } from './MapData';
import { SOLID_TILE_INDICES, TILE_INDEX } from './tiles';

/** Depths: ground < soil < crops < objects < (player = 10) < above. Debug overlays sit in between / on top. */
const DEPTH = { ground: 0, soil: 0.5, crops: 0.7, objects: 1, above: 30 } as const;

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
    private readonly soilLayer: Tilemaps.TilemapLayer;
    private readonly cropLayer: Tilemaps.TilemapLayer;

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

        // Farm layers start empty; filled from the soil state via showSoil.
        const empty = () => data.ground.map(row => row.map(() => -1));
        this.soilLayer = this.createLayer(scene, empty(), DEPTH.soil, false);
        this.cropLayer = this.createLayer(scene, empty(), DEPTH.crops, false);

        this.solidLayers = [ground, objects];
    }

    /** Draw a farm tile as the soil state says (null = untouched ground). */
    showSoil (tx: number, ty: number, cell: Readonly<SoilCell> | null)
    {
        if (cell) { this.soilLayer.putTileAt(TILE_INDEX[`soil_${cell.state}`], tx, ty); }
        else { this.soilLayer.removeTileAt(tx, ty); }

        if (cell?.crop) { this.cropLayer.putTileAt(TILE_INDEX[cropTile(cell.crop.id, cell.crop.days)], tx, ty); }
        else { this.cropLayer.removeTileAt(tx, ty); }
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

    /**
     * Grid for walking: like the level itself, but warps are blocked so a route never passes through
     * a door by accident. A warp tile is only entered if it is `goal`.
     */
    walkGrid (goal?: TilePoint): Grid
    {
        return {
            cols: this.cols,
            rows: this.rows,
            isBlocked: (x, y) =>
                this.isBlocked(x, y)
                || (this.warpAt(x, y) !== undefined && !(goal && x === goal.x && y === goal.y)),
        };
    }

    /** World-space waypoints for a tile path (the first tile, where we already stand, is dropped). */
    waypoints (path: TilePoint[]): PMath.Vector2[]
    {
        const points = path.map(t => this.tileCenter(t.x, t.y));
        if (points.length > 1) { points.shift(); }
        return points;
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
