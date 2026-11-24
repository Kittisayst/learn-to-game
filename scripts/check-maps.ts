// Validate every map in src/game/maps/*.json.
//
//   npm run map:check            summary + problems (exit code 1 if any map has errors)
//   npm run map:check -- --show  also print an ASCII overview of each map
//
// Runs under plain Node (type stripping), so it may only import Phaser-free modules.

import { readdirSync, readFileSync } from 'node:fs';
import { analyzeMap } from '../src/game/world/MapData.ts';
import type { MapJson, ParsedMap } from '../src/game/world/MapData.ts';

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

process.exit(failed ? 1 : 0);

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
