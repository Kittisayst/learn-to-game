// Tile registry: the single place that defines what each named tile is.
// Maps refer to tiles by NAME. The art is public/assets/tiles.png, drawn by art/tiles.px.js, in the
// same order as TILES (`npm run map:check` verifies this). Pure data, no Phaser: also used by Node.

export interface TileDef
{
    name: string;
    /** Blocks the player. */
    solid?: boolean;
    /** Farming: can be hoed. */
    tillable?: boolean;
    water?: boolean;
}

// APPEND new tiles at the end (here and in the art sheet): the index is the tile's id in the tileset image.
export const TILES: TileDef[] = [
    // --- ground ---
    { name: 'grass' },
    { name: 'dirt', tillable: true },
    { name: 'path' },
    { name: 'sand' },
    { name: 'water', solid: true, water: true },
    { name: 'wood_floor' },

    // --- objects (solid unless noted) ---
    { name: 'house_wall', solid: true },
    { name: 'plaster_wall', solid: true },
    { name: 'door' },
    { name: 'tree_trunk', solid: true },
    { name: 'rock', solid: true },
    { name: 'bush', solid: true },
    { name: 'fence', solid: true },
    { name: 'flowers' },
    { name: 'bed', solid: true },
    { name: 'table', solid: true },
    { name: 'rug' },

    // --- above (drawn over the player, never solid) ---
    { name: 'tree_top' },
    { name: 'roof' },

    // --- farm soil (drawn from game state, not used in map files) ---
    { name: 'soil_tilled' },
    { name: 'soil_watered' },

    // --- crops (drawn from game state over the soil, not used in map files) ---
    { name: 'crop_seed' },
    { name: 'crop_sprout' },
    { name: 'turnip_growing' },
    { name: 'turnip_ripe' },
    { name: 'tomato_growing' },
    { name: 'tomato_ripe' },

    // --- farm buildings (objects layer; used with right click / E) ---
    { name: 'shipping_bin', solid: true },
    { name: 'shop_stall', solid: true },

    // --- later additions ---
    { name: 'fence_post', solid: true },
    { name: 'tall_grass' }, // scythe it for fiber
    { name: 'window', solid: true },
    { name: 'door_shut', solid: true }, // a house you can't enter
    // --- only put down by the player ---
    { name: 'chest', solid: true },
    { name: 'sprinkler', solid: true },
    { name: 'stone_path' },
    // --- later additions ---
    { name: 'storage_box', solid: true }, // a box that is part of the map; opens like a chest
    // later frames of the water animation (maps use `water`)
    { name: 'water_2', solid: true, water: true },
    { name: 'water_3', solid: true, water: true },
    { name: 'water_4', solid: true, water: true },
    // more crops (drawn from game state, not used in map files)
    { name: 'potato_growing' },
    { name: 'potato_ripe' },
    { name: 'pumpkin_growing' },
    { name: 'pumpkin_ripe' },
    { name: 'lamp', solid: true }, // lights up after dark
    // more fences and the gate (drawn by world/Fences.ts, like `fence`)
    { name: 'fence_hard', solid: true },
    { name: 'fence_stone', solid: true },
    { name: 'fence_iron', solid: true },
    { name: 'gate', solid: true },
    { name: 'gate_open' },
    { name: 'torch' }, // walked past; the flame is a sprite (world/Level.ts)
    { name: 'campfire', solid: true }, // drawn as a sprite too, out or burning
    { name: 'poison_grass' }, // purple tall grass that poisons whoever walks in; scythe it
    { name: 'sign', solid: true }, // read it with a click
    // indoors: a tall wall in three rows, and the wooden edge round a room
    { name: 'wall_top', solid: true },
    { name: 'wall_paper', solid: true },
    { name: 'wall_skirt', solid: true },
    { name: 'edge_left', solid: true },
    { name: 'edge_right', solid: true },
    { name: 'edge_bottom', solid: true },
    // the villagers' walls and floors
    { name: 'mali_top', solid: true },
    { name: 'mali_paper', solid: true },
    { name: 'mali_skirt', solid: true },
    { name: 'kham_top', solid: true },
    { name: 'kham_paper', solid: true },
    { name: 'kham_skirt', solid: true },
    { name: 'floor_check' },
    { name: 'floor_dark' },
    { name: 'workbench', solid: true },
    { name: 'rock_big', solid: true },
    { name: 'bush_big', solid: true },
    // mine cavern & smelting
    { name: 'cave_floor' },
    { name: 'cave_wall', solid: true },
    { name: 'mine_entrance' },
    { name: 'furnace', solid: true },
    { name: 'copper_node', solid: true },
    { name: 'iron_node', solid: true },
    { name: 'gold_node', solid: true },
    { name: 'iridium_node', solid: true },
    { name: 'coal_node', solid: true },
    { name: 'geode_node', solid: true },
    { name: 'quartz_node', solid: true },
    { name: 'gem_node', solid: true },
    { name: 'diamond_node', solid: true },
    { name: 'quality_sprinkler', solid: true },
    { name: 'lantern', solid: true },
    { name: 'ladder_down' },
    { name: 'ladder_up' },
    { name: 'quest_board', solid: true },
    { name: 'cauldron', solid: true },
    { name: 'berry_bush', solid: true },
    { name: 'sawhorse', solid: true },
    { name: 'tanning_rack', solid: true },
    { name: 'anvil', solid: true },
    { name: 'cheese_press', solid: true },
    { name: 'loom', solid: true },
    { name: 'watchtower', solid: true },
    { name: 'spike_barricade', solid: true },
];

export const TILE_INDEX: Record<string, number> = Object.fromEntries(TILES.map((t, i) => [t.name, i]));

export function isTillable (name: string): boolean
{
    return TILES[TILE_INDEX[name]]?.tillable === true;
}

/** Tile ids that block movement (used to configure tilemap collision). */
export const SOLID_TILE_INDICES: number[] = TILES.flatMap((t, i) => (t.solid ? [i] : []));

/**
 * Character -> tile name, shared by all maps. A map may add or override
 * entries in its own `legend`. '.' is reserved for "empty".
 */
export const DEFAULT_LEGEND: Record<string, string> = {
    // ground
    g: 'grass', d: 'dirt', p: 'path', s: 'sand', '~': 'water', w: 'wood_floor',
    // objects
    H: 'house_wall', I: 'plaster_wall', D: 'door', T: 'tree_trunk', r: 'rock', O: 'rock_big', b: 'bush', W: 'bush_big',
    f: 'fence', F: 'flowers', B: 'bed', t: 'table', u: 'rug', N: 'shipping_bin', M: 'shop_stall', v: 'fence_post', a: 'tall_grass', o: 'window', x: 'door_shut', k: 'storage_box', L: 'lamp',
    S: 'fence_stone', h: 'fence_hard', n: 'fence_iron', G: 'gate', q: 'poison_grass', j: 'sign', Q: 'quest_board', '@': 'berry_bush', '=': 'sawhorse', '%': 'tanning_rack', '&': 'anvil',
    '1': 'wall_top', '2': 'wall_paper', '3': 'wall_skirt', '[': 'edge_left', ']': 'edge_right', '_': 'edge_bottom',
    '4': 'mali_top', '5': 'mali_paper', '6': 'mali_skirt', '7': 'kham_top', '8': 'kham_paper', '9': 'kham_skirt',
    z: 'floor_check', e: 'floor_dark',
    // mine
    c: 'cave_floor', '#': 'cave_wall', E: 'mine_entrance', '>': 'ladder_down', '<': 'ladder_up',
    // above
    Y: 'tree_top', R: 'roof',
};
