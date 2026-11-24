import { parseMap, type MapJson, type ParsedMap } from './MapData';

// Every src/game/maps/*.json is bundled automatically (and hot-reloaded in dev).
const modules = import.meta.glob<MapJson>('../maps/*.json', { eager: true, import: 'default' });

export const MAP_JSON: Record<string, MapJson> = {};
for (const [path, json] of Object.entries(modules))
{
    MAP_JSON[path.split('/').pop()!.replace(/\.json$/, '')] = json;
}

export const MAP_NAMES = Object.keys(MAP_JSON).sort();

/** Parse + validate a map by name. Throws if the map is missing or invalid. */
export function loadMap (name: string): ParsedMap
{
    const json = MAP_JSON[name];
    if (!json) { throw new Error(`Unknown map "${name}". Known maps: ${MAP_NAMES.join(', ')}`); }

    return parseMap(name, json, MAP_JSON);
}
