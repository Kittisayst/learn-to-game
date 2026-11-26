// Item registry. Pure data (no Phaser) so it can be shared by HUD, logic and the checker.
// Add new items by appending to ITEMS; inventory slots refer to them by id.

export type ItemKind = 'tool' | 'seed' | 'produce';

export interface ItemDef
{
    id: string;
    name: string;
    kind: ItemKind;
    /** Color of the tile highlight and swing flash. The icon is the frame named `id` in assets/items.png. */
    color: number;
    /** How long the player is locked in place while using it (ms). */
    useMs: number;
    /** Seeds only: which crop (items/crops.ts) they plant. */
    crop?: string;
    /** Price in the shop. Items with one are for sale there. */
    buyPrice?: number;
    /** Paid per item overnight when put in the shipping bin. Items without one can't be shipped. */
    sellPrice?: number;
}

export const ITEMS = {
    hoe:          { id: 'hoe',          name: 'Hoe',          kind: 'tool', color: 0x9a6b3f, useMs: 280 },
    watering_can: { id: 'watering_can', name: 'Watering Can', kind: 'tool', color: 0x3d7dd8, useMs: 320 },
    axe:          { id: 'axe',          name: 'Axe',          kind: 'tool', color: 0xc0504d, useMs: 350 },
    pickaxe:      { id: 'pickaxe',      name: 'Pickaxe',      kind: 'tool', color: 0x7f8c9a, useMs: 350 },
    scythe:       { id: 'scythe',       name: 'Scythe',       kind: 'tool', color: 0x6aa84f, useMs: 250 },

    turnip_seeds: { id: 'turnip_seeds', name: 'Turnip Seeds', kind: 'seed', color: 0xb9a15a, useMs: 150, crop: 'turnip', buyPrice: 20 },
    tomato_seeds: { id: 'tomato_seeds', name: 'Tomato Seeds', kind: 'seed', color: 0xa7763d, useMs: 150, crop: 'tomato', buyPrice: 50 },

    turnip:       { id: 'turnip',       name: 'Turnip',       kind: 'produce', color: 0xa86fc0, useMs: 200, sellPrice: 60 },
    tomato:       { id: 'tomato',       name: 'Tomato',       kind: 'produce', color: 0xd63a28, useMs: 200, sellPrice: 150 },

    wood:         { id: 'wood',         name: 'Wood',         kind: 'produce', color: 0xb07d4d, useMs: 200, sellPrice: 10 },
    stone:        { id: 'stone',        name: 'Stone',        kind: 'produce', color: 0x9a99a4, useMs: 200, sellPrice: 8 },
    fiber:        { id: 'fiber',        name: 'Fiber',        kind: 'produce', color: 0x74b355, useMs: 200, sellPrice: 4 },
} as const satisfies Record<string, ItemDef>;

export type ItemId = keyof typeof ITEMS;

export function getItem (id: string): ItemDef | undefined
{
    return (ITEMS as Record<string, ItemDef>)[id];
}
