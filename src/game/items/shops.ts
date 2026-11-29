// Who sells what. Pure data (no Phaser). Every id needs a buyPrice in items.ts (checked by `map:check`).
// All shops buy anything with a sellPrice.

export interface ShopDef
{
    title: string;
    /** Shopkeeper villager id (shown as portrait in the Shop UI). */
    owner?: string;
    /** Unlimited base supplies always stocked here. */
    stock: string[];
    /** Signature local goods supplied live by villagers (limited stock fed by NPC work/trade). */
    npcGoods?: string[];
}

export const SHOPS: Record<'farm' | 'general' | 'apothecary' | 'carpenter' | 'hunter' | 'ranch' | 'pier', ShopDef> = {
    // the stall on the farm: the basics, any time of day
    farm: { title: 'FARM SHOP', stock: ['turnip_seeds', 'tomato_seeds', 'chicken_feed', 'hen', 'hay', 'cow', 'sheep'] },
    general: {
        title: "DAO'S GENERAL STORE",
        owner: 'dao',
        stock: [
            'turnip_seeds', 'tomato_seeds', 'potato_seeds', 'pumpkin_seeds', 'chicken_feed', 'hay',
            'net', 'arrow', 'torch', 'campfire', 'lamp', 'chest', 'workbench', 'cauldron', 'cheese_press', 'loom', 'sprinkler', 'fence', 'stone_fence', 'hard_fence', 'iron_fence', 'gate', 'stone_path',
        ],
        npcGoods: ['turnip', 'egg', 'milk', 'wool', 'wood', 'health_potion', 'boar_meat', 'copper_bar'],
    },
    apothecary: {
        title: "SOMSI'S APOTHECARY",
        owner: 'somsi',
        stock: ['health_potion', 'antidote', 'stamina_tonic', 'swiftness_elixir', 'cauldron'],
        npcGoods: ['wild_herb', 'wild_berry', 'red_mushroom', 'glow_mushroom', 'moonflower'],
    },
    carpenter: {
        title: "BOUN'S CARPENTER SHOP",
        owner: 'boun',
        stock: ['fence', 'hard_fence', 'stone_fence', 'gate', 'chest', 'workbench', 'torch', 'lamp'],
        npcGoods: ['wood', 'stone'],
    },
    hunter: {
        title: "KAEO'S RANGER LODGE",
        owner: 'kaeo',
        stock: ['bow', 'arrow', 'campfire', 'torch'],
        npcGoods: ['boar_meat', 'hide', 'snake_skin', 'fang', 'grilled_boar'],
    },
    ranch: {
        title: "KHAM'S RANCH SHOP",
        owner: 'kham',
        stock: ['cow', 'sheep', 'hen', 'hay', 'chicken_feed', 'cheese_press', 'loom'],
        npcGoods: ['milk', 'wool', 'egg'],
    },
    pier: {
        title: 'PIER TRADER',
        stock: ['leather_boots', 'iron_greaves', 'ocean_striders', 'glow_ring', 'lucky_pearl_ring', 'torch', 'lantern'],
        npcGoods: ['seashell', 'coral', 'pearl'],
    },
};

export type ShopId = keyof typeof SHOPS;

/** Map a shopkeeper NPC id to the specialty shop they run. */
export const NPC_SHOP: Partial<Record<string, ShopId>> = {
    dao: 'general',
    somsi: 'apothecary',
    boun: 'carpenter',
    kaeo: 'hunter',
    kham: 'ranch',
};

/** The village shops keep these hours (minutes since midnight). */
export const OPENING = { from: 8 * 60, to: 20 * 60 };

export const isOpen = (minutes: number): boolean => minutes >= OPENING.from && minutes < OPENING.to;
