import { Math as PMath, Scene, Tilemaps } from 'phaser';
import { TextureKey, TILE_SIZE } from '../config';
import { cropTile } from '../items/crops';
import { getResource } from '../items/resources';
import type { SoilCell } from '../state/soil';
import type { Grid, TilePoint } from '../systems/Pathfinder';
import { tileInfoAt, type ParsedMap, type TileInfo, type WarpJson } from './MapData';
import { SOLID_TILE_INDICES, TILE_INDEX, TILES } from './tiles';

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
    private readonly objectLayer: Tilemaps.TilemapLayer;
    private readonly aboveLayer: Tilemaps.TilemapLayer;
    /** "x,y" of resources that have been gathered and are currently gone. */
    private readonly cleared = new Set<string>();
    /** "x,y" -> tile name of what the player has put down. */
    private readonly built = new Map<string, string>();
    /** Where each villager on this map currently is (kept up to date by systems/Villagers). */
    private readonly villagers = new Map<string, TilePoint & { standing: boolean }>();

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
        const above = this.createLayer(scene, data.above, DEPTH.above, false);
        this.objectLayer = objects;
        this.aboveLayer = above;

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
        for (const v of this.villagers.values())
        {
            if (v.standing && v.x === tx && v.y === ty) { return true; }
        }
        const built = this.built.get(`${tx},${ty}`);
        if (built) { return TILES[TILE_INDEX[built]].solid === true; }
        if (this.cleared.has(`${tx},${ty}`)) { return false; } // resources only ever stand on walkable ground
        return this.data.solid[ty][tx];
    }

    /** The outermost ring of the map: its bushes and trees are the boundary and can't be gathered. */
    isEdge (tx: number, ty: number): boolean
    {
        return tx <= 0 || ty <= 0 || tx >= this.cols - 1 || ty >= this.rows - 1;
    }

    /** Remove (or put back) the resource standing on a tile, with a tree's crown. */
    setCleared (tx: number, ty: number, cleared: boolean)
    {
        const id = this.data.objects[ty]?.[tx] ?? -1;
        // A save can outlive a map edit: only ever touch tiles that really hold a resource.
        if (!getResource(TILES[id]?.name ?? null)) { return; }

        const crown = this.data.above[ty - 1]?.[tx] === TILE_INDEX.tree_top;
        if (cleared)
        {
            this.cleared.add(`${tx},${ty}`);
            this.objectLayer.removeTileAt(tx, ty);
            if (crown) { this.aboveLayer.removeTileAt(tx, ty - 1); }
        }
        else
        {
            this.cleared.delete(`${tx},${ty}`);
            this.objectLayer.putTileAt(id, tx, ty);
            if (crown) { this.aboveLayer.putTileAt(TILE_INDEX.tree_top, tx, ty - 1); }
        }
    }

    /** Show (or with null remove) something the player put down on an empty tile. */
    setBuilt (tx: number, ty: number, tileName: string | null)
    {
        const key = `${tx},${ty}`;
        if (tileName)
        {
            this.built.set(key, tileName);
            this.objectLayer.putTileAt(TILE_INDEX[tileName], tx, ty);
        }
        else if (this.built.delete(key))
        {
            this.objectLayer.removeTileAt(tx, ty);
        }
    }

    /** If x,y shows the crown of a standing tree, the tile of its trunk. */
    trunkBelow (tx: number, ty: number): TilePoint | null
    {
        const here = this.tileInfo(tx, ty);
        const below = this.tileInfo(tx, ty + 1);
        return here?.above === 'tree_top' && !here.objects && below?.objects === 'tree_trunk' ? { x: tx, y: ty + 1 } : null;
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

    /** Record (or with null forget) a villager's tile. */
    setVillager (id: string, at: (TilePoint & { standing: boolean }) | null)
    {
        if (at) { this.villagers.set(id, at); }
        else { this.villagers.delete(id); }
    }

    npcTile (id: string): TilePoint | undefined
    {
        return this.villagers.get(id);
    }

    npcAt (tx: number, ty: number): { id: string } | undefined
    {
        for (const [id, v] of this.villagers)
        {
            if (v.x === tx && v.y === ty) { return { id }; }
        }
        return undefined;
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
        const info = tileInfoAt(this.data, tx, ty);
        if (!info) { return null; }

        if (this.cleared.has(`${tx},${ty}`)) { info.objects = null; info.solid = false; }
        const built = this.built.get(`${tx},${ty}`);
        if (built) { info.objects = built; info.solid = this.isBlocked(tx, ty); }
        if (info.above === 'tree_top' && this.cleared.has(`${tx},${ty + 1}`)) { info.above = null; }
        return info;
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
