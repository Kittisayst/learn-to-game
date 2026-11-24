// Item registry. Pure data (no Phaser) so it can be shared by HUD, logic and the checker.
// Add new items by appending to ITEMS; hotbar slots refer to them by id.

export type ItemKind = 'tool';

export interface ItemDef
{
    id: string;
    name: string;
    kind: ItemKind;
    /** Placeholder icon: background color + one letter. Replace with real art later. */
    color: number;
    glyph: string;
    /** How long the player is locked in place while using it (ms). */
    useMs: number;
}

export const ITEMS = {
    hoe:          { id: 'hoe',          name: 'Hoe',          kind: 'tool', color: 0x9a6b3f, glyph: 'H', useMs: 280 },
    watering_can: { id: 'watering_can', name: 'Watering Can', kind: 'tool', color: 0x3d7dd8, glyph: 'W', useMs: 320 },
    axe:          { id: 'axe',          name: 'Axe',          kind: 'tool', color: 0xc0504d, glyph: 'A', useMs: 350 },
    pickaxe:      { id: 'pickaxe',      name: 'Pickaxe',      kind: 'tool', color: 0x7f8c9a, glyph: 'P', useMs: 350 },
    scythe:       { id: 'scythe',       name: 'Scythe',       kind: 'tool', color: 0x6aa84f, glyph: 'S', useMs: 250 },
} as const satisfies Record<string, ItemDef>;

export type ItemId = keyof typeof ITEMS;

export function getItem (id: string): ItemDef | undefined
{
    return (ITEMS as Record<string, ItemDef>)[id];
}
