// Validate every map in src/game/maps/*.json, and that the art matches the tile and item registries,
// that villager schedules can be walked and that their dialogue holds together.
//
//   npm run map:check            summary + problems (exit code 1 if any map has errors)
//   npm run map:check -- --show  also print an ASCII overview of each map
//
// Runs under plain Node (type stripping), so it may only import Phaser-free modules.

import { readdirSync, readFileSync } from 'node:fs';
import { analyzeMap } from '../src/game/world/MapData.ts';
import type { MapJson, ParsedMap } from '../src/game/world/MapData.ts';
import { TILES } from '../src/game/world/tiles.ts';
import { FURNITURE } from '../src/game/world/furniture.ts';
import { BUILDINGS } from '../src/game/world/buildings.ts';
import { getItem, ITEMS } from '../src/game/items/items.ts';
import { SHOPS } from '../src/game/items/shops.ts';
import { COLLECTIBLES } from '../src/game/items/collectibles.ts';
import { validateGraph, type Graph } from '../src/game/dialogue/runner.ts';
import { NPCS, type NpcDef } from '../src/game/npcs/npcs.ts';
import { findPath } from '../src/game/systems/Pathfinder.ts';
import { DAY_START_MINUTES } from '../src/game/config.ts';

const show = process.argv.includes('--show');
const dir = new URL('../src/game/maps/', import.meta.url);

const all: Record<string, MapJson> = {};
for (const file of readdirSync(dir).filter(f => f.endsWith('.json')).sort())
{
    const name = file.replace(/\.json$/, '');
    try
    {
        all[name] = JSON.parse(readFileSync(new URL(file, dir), 'utf8')) as MapJson;
    }
    catch (e)
    {
        console.error(`✗ ${file}: not valid JSON (${(e as Error).message})`);
        process.exit(1);
    }
}

let failed = false;

for (const [name, json] of Object.entries(all))
{
    const { errors, warnings, map } = analyzeMap(name, json, all);
    const size = map ? `${map.cols}x${map.rows}` : '?';
    const status = errors.length > 0 ? '✗' : '✓';

    console.log(`${status} ${name} (${size}, ${map?.warps.length ?? 0} warps, ${Object.keys(json.spawns ?? {}).length} spawns)`);
    errors.slice(0, 30).forEach(e => console.log(`    error: ${e}`));
    if (errors.length > 30) { console.log(`    ... and ${errors.length - 30} more errors`); }
    warnings.forEach(w => console.log(`    warn:  ${w}`));

    if (errors.length > 0) { failed = true; }
    if (show && map) { console.log(overview(map)); }
}

if (Object.keys(all).length === 0)
{
    console.error('No maps found in src/game/maps/');
    failed = true;
}

if (!checkTileset()) { failed = true; }
if (!checkIcons()) { failed = true; }
if (!checkBuildings()) { failed = true; }
if (!checkFurniture()) { failed = true; }
if (!checkShops()) { failed = true; }
if (!checkVillagers()) { failed = true; }

process.exit(failed ? 1 : 0);

/** The sheet (public/assets/tiles.json, from pxl) must list the tiles in TILES order, 8 per row. */
function checkTileset (): boolean
{
    const sheet = JSON.parse(readFileSync(new URL('../public/assets/tiles.json', import.meta.url), 'utf8')) as
        { frames: Record<string, { frame: { x: number; y: number } }> };

    const wrong = TILES.filter(({ name }, i) =>
    {
        const frame = sheet.frames[name]?.frame;
        return !frame || frame.x !== (i % 8) * 16 || frame.y !== Math.floor(i / 8) * 16;
    });
    const extra = Object.keys(sheet.frames).length - TILES.length;

    if (wrong.length === 0 && extra === 0)
    {
        console.log(`✓ tileset (${TILES.length} tiles)`);
        return true;
    }

    console.log('✗ tileset: art/tiles.px.js and world/tiles.ts disagree (rebuild the art, see art/README.md)');
    wrong.forEach(t => console.log(`    error: "${t.name}" is missing from the sheet or in the wrong place`));
    if (extra > 0) { console.log(`    error: the sheet has ${extra} more tile(s) than TILES`); }
    return false;
}

/** Shops may only stock real items that have a price. */
function checkShops (): boolean
{
    const wrong = Object.values(SHOPS).flatMap(shop => shop.stock.filter(id => !getItem(id)?.buyPrice));
    const unknown = COLLECTIBLES.filter(c => !getItem(c.item));
    if (unknown.length > 0)
    {
        console.log(`✗ collection book asks for unknown items: ${unknown.map(c => c.item).join(', ')}`);
        return false;
    }
    console.log(wrong.length === 0 ? '✓ shops' : `✗ shops stock items without a buyPrice: ${wrong.join(', ')}`);
    return wrong.length === 0;
}

/** Every building needs art as wide as its footprint (public/assets/buildings.json, from pxl). */
function checkBuildings (): boolean
{
    const sheet = JSON.parse(readFileSync(new URL('../public/assets/buildings.json', import.meta.url), 'utf8')) as
        { frames: Record<string, { frame: { w: number } }> };

    const wrong = Object.entries(BUILDINGS).filter(([type, def]) => sheet.frames[type]?.frame.w !== def.w * 16);
    if (wrong.length === 0)
    {
        console.log(`✓ buildings (${Object.keys(BUILDINGS).length})`);
        return true;
    }

    console.log(`✗ buildings: missing or wrong width: ${wrong.map(([type]) => type).join(', ')} (see art/README.md)`);
    return false;
}

/** Every piece of furniture needs its picture (public/assets/furniture.json, from pxl). */
function checkFurniture (): boolean
{
    const sheet = JSON.parse(readFileSync(new URL('../public/assets/furniture.json', import.meta.url), 'utf8')) as
        { frames: Record<string, unknown> };

    const wanted = ['sleeper', ...Object.entries(FURNITURE).flatMap(([type, def]) => def.frames ?? [type])];
    const missing = wanted.filter(frame => !(frame in sheet.frames));
    console.log(missing.length === 0
        ? `✓ furniture (${Object.keys(FURNITURE).length})`
        : `✗ furniture: no art for ${missing.join(', ')} (see art/README.md)`);
    return missing.length === 0;
}

/** Every item needs an icon frame named after it (public/assets/items.json), in a cell of its own. */
function checkIcons (): boolean
{
    const sheet = JSON.parse(readFileSync(new URL('../public/assets/items.json', import.meta.url), 'utf8')) as
        { frames: Record<string, { frame: { x: number; y: number } }> };

    const missing = Object.keys(ITEMS).filter(id => !(id in sheet.frames));

    // Two icons in one cell means one of them shows the other's picture.
    const cells = new Map<string, string[]>();
    for (const [id, { frame }] of Object.entries(sheet.frames))
    {
        const cell = `${frame.x},${frame.y}`;
        cells.set(cell, [...(cells.get(cell) ?? []), id]);
    }
    const shared = [...cells.values()].filter(ids => ids.length > 1);
    if (shared.length > 0)
    {
        console.log(`✗ item icons: sharing a cell: ${shared.map(ids => ids.join(' + ')).join(', ')}`);
        return false;
    }

    if (missing.length === 0)
    {
        console.log(`✓ item icons (${Object.keys(ITEMS).length} items)`);
        return true;
    }

    console.log(`✗ item icons: no art for ${missing.join(', ')} (see art/README.md)`);
    return false;
}

/** Each villager needs a walkable schedule, sprites, gifts that exist and sound dialogue. */
function checkVillagers (): boolean
{
    const readJson = <T>(path: string): T => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as T;
    const strings = readJson<Record<string, string>>('../src/game/dialogue/strings.en.json');
    const frames = readJson<{ frames: Record<string, unknown> }>('../public/assets/npcs.json').frames;
    const items = Object.keys(ITEMS);
    const problems: string[] = [];

    for (const npc of Object.values(NPCS))
    {
        checkSchedule(npc).forEach(p => problems.push(`${npc.id}: ${p}`));
        npc.loves.filter(id => !items.includes(id)).forEach(id => problems.push(`${npc.id} loves unknown item "${id}"`));
        ['down', 'left', 'right', 'up'].flatMap(f => [f, `${f}_a`, `${f}_b`]).filter(f => !(`${npc.id}_${f}` in frames))
            .forEach(f => problems.push(`no sprite frame ${npc.id}_${f} (see art/README.md)`));

        try
        {
            const graph = readJson<Graph>(`../src/game/dialogue/${npc.id}.json`);
            validateGraph(npc.id, graph, strings, items).forEach(p => problems.push(`dialogue/${npc.id}.json: ${p}`));
        }
        catch (e)
        {
            problems.push(`dialogue/${npc.id}.json: ${(e as Error).message}`);
        }
    }

    if (problems.length === 0)
    {
        console.log(`✓ villagers (${Object.keys(NPCS).length}, dialogue ok)`);
        return true;
    }

    console.log('✗ villagers');
    problems.forEach(p => console.log(`    error: ${p}`));
    return false;
}

/** Stops must be walkable, reachable tiles, and consecutive maps joined by a warp. */
function checkSchedule (npc: NpcDef): string[]
{
    const problems: string[] = [];
    const { schedule } = npc;

    if (schedule[0]?.from !== DAY_START_MINUTES) { problems.push('the first stop must be at the start of the day'); }

    schedule.forEach((stop, i) =>
    {
        const label = `stop ${stop.from / 60}:00 on "${stop.map}" (${stop.x},${stop.y})`;
        if (i > 0 && stop.from <= schedule[i - 1].from) { problems.push(`${label} is out of time order`); }

        const json = all[stop.map];
        const map = json ? analyzeMap(stop.map, json, all).map : null;
        if (!map) { problems.push(`${label}: no such map`); return; }
        if (map.solid[stop.y]?.[stop.x] !== false) { problems.push(`${label} is not a walkable tile`); return; }
        if (map.warps.some(w => w.x === stop.x && w.y === stop.y)) { problems.push(`${label} is on a warp`); }

        const grid = { cols: map.cols, rows: map.rows, isBlocked: (x: number, y: number) => map.solid[y]?.[x] !== false };
        if (!findPath(grid, map.spawns.default, stop)) { problems.push(`${label} cannot be reached`); }

        const next = schedule[(i + 1) % schedule.length];
        if (next.map !== stop.map)
        {
            if (!map.warps.some(w => w.to === next.map)) { problems.push(`${label}: no way from there to "${next.map}"`); }
            if (!all[next.map]?.warps?.some(w => w.to === stop.map)) { problems.push(`${label}: "${next.map}" has no entrance from "${stop.map}"`); }
        }
    });

    return problems;
}

/** '#' solid, 'W' warp, 'S' spawn, '.' walkable. */
function overview (map: ParsedMap): string
{
    const rows: string[] = [];

    for (let y = 0; y < map.rows; y++)
    {
        let line = '    ';
        for (let x = 0; x < map.cols; x++)
        {
            if (map.warps.some(w => w.x === x && w.y === y)) { line += 'W'; }
            else if (Object.values(map.spawns).some(s => s.x === x && s.y === y)) { line += 'S'; }
            else { line += map.solid[y][x] ? '#' : '.'; }
        }
        rows.push(line);
    }

    return rows.join('\n');
}
