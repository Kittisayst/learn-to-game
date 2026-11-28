// Things standing on the map that a tool can gather. Pure data (no Phaser).
// Keyed by the tile name on the `objects` layer; any map that places the tile gets the behaviour.

export interface ResourceDef
{
    name: string;
    /** Item id of the tool that works on it. */
    tool: 'axe' | 'pickaxe' | 'scythe';
    /** Swings needed to bring it down. */
    hits: number;
    /** Item id you receive, and how many (inclusive range). */
    drop: string;
    min: number;
    max: number;
    /** Days until it stands there again. */
    regrowDays: number;
    /** Colors of the chips that fly off. */
    chips: number[];
}

export const RESOURCES: Record<string, ResourceDef> = {
    tree_trunk: { name: 'Tree', tool: 'axe', hits: 4, drop: 'wood', min: 3, max: 5, regrowDays: 7, chips: [0xb07d4d, 0x8d5f3a, 0x5e9c48] },
    rock: { name: 'Small rock', tool: 'pickaxe', hits: 2, drop: 'stone', min: 1, max: 2, regrowDays: 4, chips: [0xaaaab4, 0x74737f, 0xdcdce4] },
    rock_big: { name: 'Large rock', tool: 'pickaxe', hits: 5, drop: 'stone', min: 4, max: 6, regrowDays: 7, chips: [0xaaaab4, 0x74737f, 0xdcdce4] },
    bush: { name: 'Small bush', tool: 'scythe', hits: 1, drop: 'fiber', min: 1, max: 2, regrowDays: 3, chips: [0x5e9c48, 0x74b355, 0x2f6e3a] },
    bush_big: { name: 'Large bush', tool: 'scythe', hits: 3, drop: 'fiber', min: 4, max: 6, regrowDays: 6, chips: [0x5e9c48, 0x74b355, 0xd9432f] },
    poison_grass: { name: 'Poison grass', tool: 'scythe', hits: 1, drop: 'fiber', min: 0, max: 0, regrowDays: 3, chips: [0x9a5bb0, 0xc98ad8, 0x5f3a72] },
    tall_grass: { name: 'Tall grass', tool: 'scythe', hits: 1, drop: 'fiber', min: 0, max: 1, regrowDays: 3, chips: [0x74b355, 0x93c764, 0x4c8640] },
};

export function getResource (tileName: string | null): ResourceDef | undefined
{
    return tileName !== null && Object.prototype.hasOwnProperty.call(RESOURCES, tileName) ? RESOURCES[tileName] : undefined;
}
