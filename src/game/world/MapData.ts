// Map file format: types, parsing and validation.
// Pure (no Phaser) so the same code runs in the game and in scripts/check-maps.ts.
// Imports use explicit .ts extensions so Node can run this file directly.

import { BEASTS, type BeastId } from '../beasts/species.ts';
import { findPath } from '../systems/Pathfinder.ts';
import { getBuilding } from './buildings.ts';
import { getFurniture } from './furniture.ts';
import type { Grid } from '../systems/Pathfinder.ts';
import { DEFAULT_LEGEND, TILES, TILE_INDEX } from './tiles.ts';

export const EMPTY_CHAR = '.';

export interface SpawnJson { x: number; y: number }
export interface WarpJson { x: number; y: number; to: string; spawn: string }
/** A building from world/buildings.ts; x,y is the top-left tile of its footprint. */
export interface BuildingJson { type: string; x: number; y: number }
/** A piece of furniture from world/furniture.ts; x,y is the top-left tile of its footprint. */
export interface FurnitureJson { type: string; x: number; y: number }
/** A beehive hanging in the tree on this tile. */
export interface HiveJson { x: number; y: number }
/** How many of each dangerous animal live on a map (beasts/species.ts). */
export type BeastCounts = Partial<Record<BeastId, number>>;


/** The shape of src/game/maps/<name>.json */
export interface MapJson
{
    /** Extra / overriding char -> tile name entries (merged over DEFAULT_LEGEND). */
    legend?: Record<string, string>;
    layers: {
        ground: string[];     // required, no empty cells
        objects?: string[];   // solid props, doors, furniture
        above?: string[];     // drawn over the player (roofs, tree tops)
    };
    spawns: Record<string, SpawnJson>;   // must include "default"
    warps?: WarpJson[];
    buildings?: BuildingJson[];
    furniture?: FurnitureJson[];
    hives?: HiveJson[];
    /** Straw combat training dummies standing at these tiles. */
    dummies?: SpawnJson[];
    beasts?: BeastCounts;
    /** Bees go for anyone near a hive, not only for whoever robs it badly. */
    angryBees?: boolean;
    /** Outdoors: draw a cliff and woods around the map (world/Border.ts). */
    border?: boolean;
    /** Underground / cavern: always dark regardless of time of day; torches and lamps light the way. */
    dark?: boolean;
}

export interface ParsedMap
{
    name: string;
    cols: number;
    rows: number;
    /** Tile ids per layer, [y][x]. -1 = empty. */
    ground: number[][];
    objects: number[][];
    above: number[][];
    /** Blocked cells (a solid tile in ground or objects). */
    solid: boolean[][];
    spawns: Record<string, SpawnJson>;
    warps: WarpJson[];
    buildings: BuildingJson[];
    furniture: FurnitureJson[];
    hives: HiveJson[];
    dummies: SpawnJson[];
    beasts: BeastCounts;
    angryBees: boolean;
    border: boolean;
    dark: boolean;
}

/** What is on one tile, for debug display. */
export interface TileInfo
{
    ground: string | null;
    objects: string | null;
    above: string | null;
    solid: boolean;
    warp: string | null;
}

export interface MapReport
{
    errors: string[];
    warnings: string[];
    map: ParsedMap | null;
}

/**
 * Validate a map and, if its structure is sound, parse it.
 * Pass `all` (every map by name) to also check warp targets.
 */
export function analyzeMap (name: string, json: MapJson, all: Record<string, MapJson> = {}): MapReport
{
    const errors: string[] = [];
    const warnings: string[] = [];

    const legend: Record<string, string> = { ...DEFAULT_LEGEND, ...json.legend };
    for (const [ch, tile] of Object.entries(legend))
    {
        if (ch.length !== 1) { errors.push(`legend key "${ch}" must be a single character`); }
        if (ch === EMPTY_CHAR) { errors.push(`legend key "${EMPTY_CHAR}" is reserved for empty`); }
        if (!(tile in TILE_INDEX)) { errors.push(`legend "${ch}" -> unknown tile "${tile}"`); }
    }

    const groundLines = json.layers?.ground;
    if (!Array.isArray(groundLines) || groundLines.length === 0)
    {
        errors.push('layers.ground is missing or empty');
        return { errors, warnings, map: null };
    }

    const rows = groundLines.length;
    const cols = groundLines[0].length;

    const parseLayer = (layer: 'ground' | 'objects' | 'above', lines: string[] | undefined): number[][] =>
    {
        const grid: number[][] = [];

        if (lines && lines.length !== rows)
        {
            errors.push(`layers.${layer} has ${lines.length} rows, ground has ${rows}`);
        }

        for (let y = 0; y < rows; y++)
        {
            const line = lines?.[y] ?? '';
            if (lines && line.length !== cols)
            {
                errors.push(`layers.${layer} row ${y} is ${line.length} wide, expected ${cols}`);
            }

            const row: number[] = [];
            for (let x = 0; x < cols; x++)
            {
                const ch = lines ? (line[x] ?? EMPTY_CHAR) : EMPTY_CHAR;

                if (ch === EMPTY_CHAR)
                {
                    if (layer === 'ground') { errors.push(`layers.ground has an empty cell at ${x},${y}`); }
                    row.push(-1);
                    continue;
                }

                const tile = legend[ch];
                if (tile === undefined)
                {
                    errors.push(`layers.${layer} (${x},${y}): "${ch}" is not in the legend`);
                    row.push(-1);
                    continue;
                }

                row.push(TILE_INDEX[tile] ?? -1);
            }
            grid.push(row);
        }

        return grid;
    };

    const ground = parseLayer('ground', groundLines);
    const objects = parseLayer('objects', json.layers.objects);
    const above = parseLayer('above', json.layers.above);

    // A building fills its footprint on the objects layer, so it blocks like any wall.
    const buildings = json.buildings ?? [];
    for (const { type, x, y } of errors.length > 0 ? [] : buildings)
    {
        const def = getBuilding(type);
        const label = `building "${type}" at (${x},${y})`;
        if (!def) { errors.push(`${label}: unknown type`); continue; }
        if (x < 0 || y < 0 || x + def.w > cols || y + def.h > rows) { errors.push(`${label} does not fit in the map`); continue; }

        let overlaps = false;
        for (let ty = y; ty < y + def.h; ty++)
        {
            for (let tx = x; tx < x + def.w; tx++)
            {
                overlaps ||= objects[ty][tx] !== -1;
                const entrance = def.door !== null && tx === x + def.door && ty === y + def.h - 1
                    && (json.warps ?? []).some(w => w.x === tx && w.y === ty);
                objects[ty][tx] = TILE_INDEX[entrance ? 'door' : 'house_wall'];
            }
        }
        if (overlaps) { errors.push(`${label} overlaps something on the objects layer or another building`); }
    }

    // Solid furniture blocks like a wall; a bed is marked as one, so it can be slept in.
    const furniture = json.furniture ?? [];
    for (const { type, x, y } of errors.length > 0 ? [] : furniture)
    {
        const def = getFurniture(type);
        const label = `furniture "${type}" at (${x},${y})`;
        if (!def) { errors.push(`${label}: unknown type`); continue; }
        if (x < 0 || y < 0 || x + def.w > cols || y + def.h > rows) { errors.push(`${label} does not fit in the map`); continue; }
        if (def.kind !== 'solid') { continue; }

        for (let ty = y; ty < y + def.h; ty++)
        {
            for (let tx = x; tx < x + def.w; tx++)
            {
                if (objects[ty][tx] !== -1) { errors.push(`${label} overlaps something at (${tx},${ty})`); }
                objects[ty][tx] = TILE_INDEX[def.bed ? 'bed' : 'house_wall'];
            }
        }
    }

    const hives = json.hives ?? [];
    for (const { x, y } of hives)
    {
        if (objects[y]?.[x] !== TILE_INDEX.tree_trunk) { errors.push(`hive at (${x},${y}): there is no tree there`); }
    }

    for (const [beast, count] of Object.entries(json.beasts ?? {}))
    {
        if (!Object.prototype.hasOwnProperty.call(BEASTS, beast) || !Number.isInteger(count) || count < 0)
        {
            errors.push(`beasts: "${beast}": ${count} is not a known animal with a count`);
        }
    }

    if (errors.length > 0) { return { errors, warnings, map: null }; }

    const solid = ground.map((row, y) => row.map((g, x) =>
        isSolidId(g) || isSolidId(objects[y][x])));

    const map: ParsedMap = {
        name, cols, rows, ground, objects, above, solid,
        spawns: json.spawns ?? {},
        warps: json.warps ?? [],
        buildings,
        furniture,
        hives,
        dummies: json.dummies ?? [],
        beasts: json.beasts ?? {},
        angryBees: json.angryBees === true,
        border: json.border === true,
        dark: json.dark === true,
    };

    checkSemantics(map, all, errors, warnings);

    return { errors, warnings, map };
}

/** Parse a map for the game. Throws with every problem listed if it is invalid. */
export function parseMap (name: string, json: MapJson, all: Record<string, MapJson> = {}): ParsedMap
{
    const { errors, warnings, map } = analyzeMap(name, json, all);

    warnings.forEach(w => console.warn(`[map ${name}] ${w}`));

    if (errors.length > 0 || !map)
    {
        throw new Error(`Map "${name}" is invalid:\n - ${errors.slice(0, 20).join('\n - ')}`);
    }

    return map;
}

export function tileInfoAt (map: ParsedMap, tx: number, ty: number): TileInfo | null
{
    if (tx < 0 || ty < 0 || tx >= map.cols || ty >= map.rows) { return null; }

    const nameOf = (id: number) => (id >= 0 ? TILES[id].name : null);
    const warp = map.warps.find(w => w.x === tx && w.y === ty);

    return {
        ground: nameOf(map.ground[ty][tx]),
        objects: nameOf(map.objects[ty][tx]),
        above: nameOf(map.above[ty][tx]),
        solid: map.solid[ty][tx],
        warp: warp ? `${warp.to}:${warp.spawn}` : null,
    };
}

function isSolidId (id: number): boolean
{
    return id >= 0 && TILES[id].solid === true;
}

function checkSemantics (map: ParsedMap, all: Record<string, MapJson>, errors: string[], warnings: string[])
{
    const inBounds = (x: number, y: number) => x >= 0 && y >= 0 && x < map.cols && y < map.rows;
    const grid: Grid = {
        cols: map.cols,
        rows: map.rows,
        isBlocked: (x, y) => !inBounds(x, y) || map.solid[y][x],
    };

    if (!map.spawns.default) { errors.push('spawns.default is required'); }

    const targets: { label: string; x: number; y: number }[] = [];

    for (const [spawnName, s] of Object.entries(map.spawns))
    {
        if (!inBounds(s.x, s.y)) { errors.push(`spawn "${spawnName}" (${s.x},${s.y}) is out of bounds`); continue; }
        if (map.solid[s.y][s.x]) { errors.push(`spawn "${spawnName}" (${s.x},${s.y}) is on a solid tile`); continue; }
        if (map.warps.some(w => w.x === s.x && w.y === s.y))
        {
            errors.push(`spawn "${spawnName}" (${s.x},${s.y}) is on a warp tile (it would warp straight back)`);
        }
        targets.push({ label: `spawn "${spawnName}"`, ...s });
    }

    map.warps.forEach((w, i) =>
    {
        const label = `warp #${i} (${w.x},${w.y}) -> ${w.to}:${w.spawn}`;

        if (!inBounds(w.x, w.y)) { errors.push(`${label} is out of bounds`); return; }
        if (map.solid[w.y][w.x]) { errors.push(`${label} is on a solid tile`); return; }

        const known = Object.keys(all).length > 0;
        if (known)
        {
            const target = all[w.to];
            if (!target) { errors.push(`${label}: map "${w.to}" does not exist`); }
            else if (!target.spawns?.[w.spawn]) { errors.push(`${label}: map "${w.to}" has no spawn "${w.spawn}"`); }
        }

        targets.push({ label, x: w.x, y: w.y });
    });

    // Everything must be reachable from the default spawn.
    const origin = map.spawns.default;
    if (origin && inBounds(origin.x, origin.y) && !map.solid[origin.y][origin.x])
    {
        for (const t of targets)
        {
            if (!inBounds(t.x, t.y) || map.solid[t.y][t.x]) { continue; }
            if (!findPath(grid, { x: origin.x, y: origin.y }, { x: t.x, y: t.y }))
            {
                errors.push(`${t.label} at (${t.x},${t.y}) is not reachable from spawn "default"`);
            }
        }
    }

    if (map.warps.length === 0) { warnings.push('map has no warps, so the player can never leave it'); }
}
