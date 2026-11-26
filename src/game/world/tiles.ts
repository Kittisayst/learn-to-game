// Tile registry: the single place that defines what each named tile is.
// Maps refer to tiles by NAME, so swapping placeholder art for real art
// (or reordering this list) never requires editing a map file.
// Pure data, no Phaser: also used by the Node map checker.

export type DrawOp =
    | ['rect', number, number, number, number, string]   // x, y, w, h, color
    | ['circle', number, number, number, string];        // cx, cy, r, color

export interface TileDef
{
    name: string;
    /** Blocks the player. */
    solid?: boolean;
    /** Farming: can be hoed. */
    tillable?: boolean;
    water?: boolean;
    /** Placeholder art for a 16x16 tile. Leave the background out for tiles that sit on top of the ground. */
    draw: DrawOp[];
}

const R = (x: number, y: number, w: number, h: number, c: string): DrawOp => ['rect', x, y, w, h, c];
const C = (x: number, y: number, r: number, c: string): DrawOp => ['circle', x, y, r, c];
const base = (c: string): DrawOp => R(0, 0, 16, 16, c);

// APPEND new tiles at the end: the index is the tile's id in the tileset image.
export const TILES: TileDef[] = [
    // --- ground ---
    { name: 'grass', draw: [base('#5a9e45'), R(3, 4, 1, 1, '#6bb255'), R(10, 2, 1, 1, '#6bb255'), R(7, 11, 1, 1, '#6bb255'), R(13, 9, 1, 1, '#6bb255'), R(2, 13, 1, 1, '#4d8a3a'), R(12, 14, 1, 1, '#4d8a3a')] },
    { name: 'dirt', tillable: true, draw: [base('#8a6a45'), R(2, 3, 2, 1, '#7a5b3a'), R(9, 6, 2, 1, '#9a7852'), R(5, 12, 2, 1, '#7a5b3a'), R(12, 11, 1, 1, '#9a7852')] },
    { name: 'path', draw: [base('#b79b6e'), R(3, 3, 1, 1, '#a68a5f'), R(11, 7, 2, 1, '#c7ab7e'), R(6, 12, 1, 1, '#a68a5f')] },
    { name: 'sand', draw: [base('#e0cd8f'), R(4, 5, 1, 1, '#cdb97a'), R(11, 10, 1, 1, '#cdb97a'), R(7, 13, 1, 1, '#efdfa5')] },
    { name: 'water', solid: true, water: true, draw: [base('#3a79c4'), R(3, 5, 6, 1, '#5b9be0'), R(9, 11, 5, 1, '#5b9be0')] },
    { name: 'wood_floor', draw: [base('#a8794a'), R(0, 5, 16, 1, '#8c6038'), R(0, 10, 16, 1, '#8c6038'), R(0, 15, 16, 1, '#8c6038'), R(8, 0, 1, 5, '#8c6038'), R(4, 6, 1, 4, '#8c6038'), R(11, 11, 1, 4, '#8c6038')] },

    // --- objects (solid unless noted) ---
    { name: 'house_wall', solid: true, draw: [base('#8b5e3c'), R(0, 0, 16, 2, '#a67650'), R(0, 14, 16, 2, '#6a4429'), R(5, 2, 1, 12, '#744c30'), R(10, 2, 1, 12, '#744c30')] },
    { name: 'plaster_wall', solid: true, draw: [base('#d8c8a8'), R(0, 0, 16, 1, '#ece0c4'), R(0, 13, 16, 3, '#b8a888')] },
    { name: 'door', draw: [base('#5a3a22'), R(3, 2, 10, 14, '#3d2615'), C(11, 9, 1, '#e8c547')] },
    { name: 'tree_trunk', solid: true, draw: [R(6, 0, 4, 16, '#6b4423'), R(6, 0, 1, 16, '#7d5230'), R(5, 13, 6, 3, '#6b4423')] },
    { name: 'rock', solid: true, draw: [C(8, 10, 5, '#7d7d85'), C(6, 8, 2, '#9a9aa3')] },
    { name: 'bush', solid: true, draw: [C(8, 9, 6, '#2f8a3c'), C(6, 7, 2, '#46a653'), C(11, 11, 2, '#267a33')] },
    { name: 'fence', solid: true, draw: [R(0, 5, 16, 2, '#c29a63'), R(0, 10, 16, 2, '#c29a63'), R(1, 2, 3, 13, '#a67c47'), R(12, 2, 3, 13, '#a67c47')] },
    { name: 'flowers', draw: [R(3, 10, 1, 3, '#3f8a3a'), C(3, 9, 2, '#e84a7a'), R(10, 8, 1, 4, '#3f8a3a'), C(10, 7, 2, '#ffd23f')] },
    { name: 'bed', solid: true, draw: [R(1, 1, 14, 14, '#e8e0d0'), R(2, 2, 12, 4, '#ffffff'), R(1, 7, 14, 8, '#3a6fb0')] },
    { name: 'table', solid: true, draw: [R(1, 3, 14, 10, '#8b5a2b'), R(1, 3, 14, 2, '#a8743a'), R(2, 13, 2, 2, '#6a4220'), R(12, 13, 2, 2, '#6a4220')] },
    { name: 'rug', draw: [R(1, 1, 14, 14, '#a33a3a'), R(3, 3, 10, 10, '#c9585a')] },

    // --- above (drawn over the player, never solid) ---
    { name: 'tree_top', draw: [C(8, 10, 7, '#2f7a32'), C(5, 8, 5, '#378a3a'), C(11, 8, 5, '#378a3a'), C(6, 6, 2, '#4fa851')] },
    { name: 'roof', draw: [base('#b4452f'), R(0, 3, 16, 1, '#8f3322'), R(0, 8, 16, 1, '#8f3322'), R(0, 13, 16, 1, '#8f3322')] },

    // --- farm soil (drawn from game state, not used in map files) ---
    { name: 'soil_tilled', draw: [R(1, 1, 14, 14, '#6e4f30'), R(2, 3, 12, 2, '#503820'), R(2, 7, 12, 2, '#503820'), R(2, 11, 12, 2, '#503820')] },
    { name: 'soil_watered', draw: [R(1, 1, 14, 14, '#46322a'), R(2, 3, 12, 2, '#2b1f22'), R(2, 7, 12, 2, '#2b1f22'), R(2, 11, 12, 2, '#2b1f22'), R(4, 5, 2, 1, '#6d7fa8'), R(10, 9, 2, 1, '#6d7fa8')] },

    // --- crops (drawn from game state over the soil, not used in map files) ---
    { name: 'crop_seed', draw: [C(5, 6, 1, '#e8d9a0'), C(11, 8, 1, '#e8d9a0'), C(7, 11, 1, '#e8d9a0')] },
    { name: 'crop_sprout', draw: [R(7, 8, 2, 5, '#4fa83c'), C(5, 8, 2, '#6cc653'), C(11, 8, 2, '#6cc653')] },
    { name: 'turnip_growing', draw: [R(7, 6, 2, 7, '#3f8a3a'), C(4, 7, 3, '#4fa83c'), C(12, 7, 3, '#4fa83c'), C(8, 4, 3, '#6cc653')] },
    { name: 'turnip_ripe', draw: [C(4, 5, 3, '#4fa83c'), C(12, 5, 3, '#4fa83c'), C(8, 3, 3, '#6cc653'), C(8, 11, 5, '#a86fc0'), C(8, 13, 3, '#f2e9f5')] },
    { name: 'tomato_growing', draw: [R(7, 3, 2, 11, '#3f8a3a'), C(5, 6, 3, '#4fa83c'), C(11, 9, 3, '#4fa83c'), C(8, 4, 2, '#6cc653')] },
    { name: 'tomato_ripe', draw: [R(7, 2, 2, 12, '#3f8a3a'), C(5, 5, 3, '#4fa83c'), C(11, 7, 3, '#4fa83c'), C(5, 9, 3, '#d63a28'), C(11, 11, 3, '#d63a28'), C(9, 4, 2, '#e85a3a')] },

    // --- farm buildings (objects layer; used with right click / E) ---
    { name: 'shipping_bin', solid: true, draw: [R(1, 4, 14, 11, '#9a6b3f'), R(1, 4, 14, 3, '#b98a55'), R(1, 7, 14, 1, '#5e3f22'), R(4, 8, 1, 7, '#7a522e'), R(11, 8, 1, 7, '#7a522e'), R(6, 9, 4, 3, '#e8c547')] },
    { name: 'shop_stall', solid: true, draw: [R(1, 8, 14, 7, '#8b5a2b'), R(1, 8, 14, 2, '#c29a63'), R(2, 3, 1, 5, '#6a4220'), R(13, 3, 1, 5, '#6a4220'), R(0, 0, 16, 4, '#d9463b'), R(3, 0, 3, 4, '#f2e9dc'), R(10, 0, 3, 4, '#f2e9dc'), C(5, 7, 1, '#d63a28'), C(10, 7, 1, '#a86fc0')] },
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
    H: 'house_wall', I: 'plaster_wall', D: 'door', T: 'tree_trunk', r: 'rock', b: 'bush',
    f: 'fence', F: 'flowers', B: 'bed', t: 'table', u: 'rug', N: 'shipping_bin', M: 'shop_stall',
    // above
    Y: 'tree_top', R: 'roof',
};
