// Who sells what. Pure data (no Phaser). Every id needs a buyPrice in items.ts (checked by `map:check`).
// All shops buy anything with a sellPrice.

export interface ShopDef
{
    title: string;
    stock: string[];
}

export const SHOPS: Record<'farm' | 'general', ShopDef> = {
    // the stall on the farm: the basics, any time of day
    farm: { title: 'FARM SHOP', stock: ['turnip_seeds', 'tomato_seeds', 'chicken_feed', 'hen'] },
    general: {
        title: 'GENERAL STORE',
        stock: [
            'turnip_seeds', 'tomato_seeds', 'potato_seeds', 'pumpkin_seeds', 'chicken_feed',
            'net', 'arrow', 'torch', 'campfire', 'lamp', 'chest', 'workbench', 'cauldron', 'sprinkler', 'fence', 'stone_fence', 'hard_fence', 'iron_fence', 'gate', 'stone_path',
        ],
    },
};

export type ShopId = keyof typeof SHOPS;

/** The village shops keep these hours (minutes since midnight). */
export const OPENING = { from: 8 * 60, to: 20 * 60 };

export const isOpen = (minutes: number): boolean => minutes >= OPENING.from && minutes < OPENING.to;
