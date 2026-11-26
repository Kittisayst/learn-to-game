// Crop registry. Pure data (no Phaser).
// A crop grows by one day each night its soil was watered. Add a crop here, plus its seed and produce
// items in items.ts and its stage tiles in world/tiles.ts.

export interface CropDef
{
    id: string;
    name: string;
    /** Watered nights from planting until ripe. */
    growDays: number;
    /** Tile names (world/tiles.ts) while growing, youngest first. */
    stages: string[];
    ripeTile: string;
    /** Item id you get when harvesting. */
    produce: string;
}

export const CROPS: Record<string, CropDef> = {
    turnip: {
        id: 'turnip', name: 'Turnip', growDays: 3,
        stages: ['crop_seed', 'crop_sprout', 'turnip_growing'], ripeTile: 'turnip_ripe',
        produce: 'turnip',
    },
    tomato: {
        id: 'tomato', name: 'Tomato', growDays: 5,
        stages: ['crop_seed', 'crop_sprout', 'tomato_growing'], ripeTile: 'tomato_ripe',
        produce: 'tomato',
    },
    potato: {
        id: 'potato', name: 'Potato', growDays: 4,
        stages: ['crop_seed', 'crop_sprout', 'potato_growing'], ripeTile: 'potato_ripe',
        produce: 'potato',
    },
    pumpkin: {
        id: 'pumpkin', name: 'Pumpkin', growDays: 8,
        stages: ['crop_seed', 'crop_sprout', 'pumpkin_growing'], ripeTile: 'pumpkin_ripe',
        produce: 'pumpkin',
    },
};

export function isRipe (cropId: string, daysGrown: number): boolean
{
    return daysGrown >= CROPS[cropId].growDays;
}

/** Which tile to draw for a crop of this age. */
export function cropTile (cropId: string, daysGrown: number): string
{
    const crop = CROPS[cropId];
    if (daysGrown >= crop.growDays) { return crop.ripeTile; }

    return crop.stages[Math.floor((daysGrown / crop.growDays) * crop.stages.length)];
}
