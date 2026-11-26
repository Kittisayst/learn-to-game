// Validate every map in src/game/maps/*.json, and that the art matches the tile and item registries.
//
//   npm run map:check            summary + problems (exit code 1 if any map has errors)
//   npm run map:check -- --show  also print an ASCII overview of each map
//
// Runs under plain Node (type stripping), so it may only import Phaser-free modules.

import { readdirSync, readFileSync } from 'node:fs';
import { analyzeMap } from '../src/game/world/MapData.ts';
import type { MapJson, ParsedMap } from '../src/game/world/MapData.ts';
import { TILES } from '../src/game/world/tiles.ts';
import { ITEMS } from '../src/game/items/items.ts';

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

/** Every item needs an icon frame named after it (public/assets/items.json, from pxl). */
function checkIcons (): boolean
{
    const sheet = JSON.parse(readFileSync(new URL('../public/assets/items.json', import.meta.url), 'utf8')) as
        { frames: Record<string, unknown> };

    const missing = Object.keys(ITEMS).filter(id => !(id in sheet.frames));
    if (missing.length === 0)
    {
        console.log(`✓ item icons (${Object.keys(ITEMS).length} items)`);
        return true;
    }

    console.log(`✗ item icons: no art for ${missing.join(', ')} (see art/README.md)`);
    return false;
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
