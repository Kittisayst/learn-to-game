// Building registry: what a map's `buildings` list may place. Each has a frame of the same name in
// public/assets/buildings.png (art/buildings.px.js), `w` tiles wide and anchored by its bottom edge.
// Pure data, no Phaser: also used by Node.

export interface BuildingDef
{
    /** Footprint in tiles: all of it blocks, except a door with a warp on it. */
    w: number;
    h: number;
    /** Footprint column of the door (bottom row), or null if there is no way in. */
    door: number | null;
}

export const BUILDINGS: Record<string, BuildingDef> = {
    // homes
    farmhouse: { w: 8, h: 6, door: 3 },
    cottage_blue: { w: 6, h: 4, door: 2 },
    cottage_green: { w: 6, h: 4, door: 2 },
    cottage_purple: { w: 6, h: 4, door: 2 },
    cabin: { w: 5, h: 4, door: 2 },
    // town
    general_store: { w: 7, h: 4, door: 3 },
    saloon: { w: 7, h: 4, door: 3 },
    blacksmith: { w: 6, h: 4, door: 2 },
    clinic: { w: 6, h: 4, door: 2 },
    carpenter: { w: 7, h: 4, door: 3 },
    // farm
    barn: { w: 7, h: 4, door: 3 },
    coop: { w: 6, h: 3, door: 2 },
    shed: { w: 5, h: 3, door: 2 },
    stable: { w: 4, h: 3, door: null },
    silo: { w: 3, h: 3, door: null },
    well: { w: 3, h: 2, door: null },
    greenhouse: { w: 7, h: 5, door: 3 },
    mill: { w: 4, h: 3, door: null },
    slime_hutch: { w: 7, h: 4, door: 3 },
};

export function getBuilding (type: string): BuildingDef | undefined
{
    return Object.prototype.hasOwnProperty.call(BUILDINGS, type) ? BUILDINGS[type] : undefined;
}
