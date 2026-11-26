// Building registry: what a map's `buildings` list may place. Each has a frame of the same name in
// public/assets/buildings.png (art/buildings.px.js), `w` tiles wide and anchored by its bottom edge.
// Pure data, no Phaser: also used by Node.

import type { LightKind } from './daylight.ts';

export interface BuildingDef
{
    /** Footprint in tiles: all of it blocks, except a door with a warp on it. */
    w: number;
    h: number;
    /** Footprint column of the door (bottom row), or null if there is no way in. */
    door: number | null;
    /** Panes that light up at night: [centre x, top, width, height] in the sprite's pixels. */
    windows?: [number, number, number, number][];
    /** Whose they are: see world/daylight.ts. Defaults to 'home'. */
    light?: LightKind;
}

export const BUILDINGS: Record<string, BuildingDef> = {
    // homes
    farmhouse: { w: 8, h: 6, door: 3, light: 'always', windows: [[64, 46, 14, 11], [22, 86, 12, 12], [86, 86, 12, 12], [110, 86, 12, 12]] },
    cottage_blue: { w: 6, h: 4, door: 2, windows: [[48, 36, 10, 10], [18, 70, 12, 12], [70, 70, 12, 12]] },
    cottage_green: { w: 6, h: 4, door: 2, windows: [[48, 36, 10, 10], [18, 70, 12, 12], [70, 70, 12, 12]] },
    cottage_purple: { w: 6, h: 4, door: 2, windows: [[48, 36, 10, 10], [18, 70, 12, 12], [70, 70, 12, 12]] },
    cabin: { w: 5, h: 4, door: 2, windows: [[17, 63, 10, 12], [63, 63, 10, 12]] },
    // town
    general_store: { w: 7, h: 4, door: 3, light: 'shop', windows: [[24, 75, 18, 12], [88, 75, 18, 12]] },
    saloon: { w: 7, h: 4, door: 3, windows: [[24, 73, 16, 14], [88, 73, 16, 14]] },
    blacksmith: { w: 6, h: 4, door: 2, light: 'shop', windows: [[17, 75, 12, 12]] },
    clinic: { w: 6, h: 4, door: 2, light: 'shop', windows: [[18, 74, 14, 13], [70, 74, 14, 13]] },
    carpenter: { w: 7, h: 4, door: 3, light: 'shop', windows: [[24, 74, 14, 12], [90, 74, 14, 12]] },
    // farm
    barn: { w: 7, h: 4, door: 3, windows: [[20, 76, 10, 10], [92, 76, 10, 10]] },
    coop: { w: 6, h: 3, door: 2, windows: [[17, 54, 10, 9]] },
    shed: { w: 5, h: 3, door: 2, windows: [[17, 51, 8, 8]] },
    stable: { w: 4, h: 3, door: null },
    silo: { w: 3, h: 3, door: null },
    well: { w: 3, h: 2, door: null },
    greenhouse: { w: 7, h: 5, door: 3 },
    mill: { w: 4, h: 3, door: null, windows: [[32, 58, 10, 10]] },
    slime_hutch: { w: 7, h: 4, door: 3 },
};

export function getBuilding (type: string): BuildingDef | undefined
{
    return Object.prototype.hasOwnProperty.call(BUILDINGS, type) ? BUILDINGS[type] : undefined;
}
