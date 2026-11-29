// Dynamic Village Economy (no Phaser):
// 1) Live NPC-supplied stock per shop (fed in real time by Somsi foraging, Boun sawing/chopping,
//    Kaeo hunting/butchering, and villagers trading at Dao's General Store).
// 2) Seasonal price modifiers (-15% abundant buy discounts, +25% seasonal sell demand)
//    and a deterministic daily Hot Item (+35% sell bonus).
import { getItem } from '../items/items.ts';
import { SHOPS, type ShopId } from '../items/shops.ts';
import { seasonFor, type SeasonId } from './seasons.ts';

/** Discount applied to seasonally abundant items when buying. */
export const SEASON_SALE_RATE = 0.85;
/** Bonus applied to seasonally in-demand items when selling. */
export const SEASON_HOT_RATE = 1.25;
/** Bonus applied to today's single featured Hot Item when selling. */
export const DAILY_HOT_RATE = 1.35;

const SEASON_SALES: Record<SeasonId, ReadonlySet<string>> = {
    spring: new Set(['wild_herb', 'turnip_seeds', 'potato_seeds']),
    summer: new Set(['wild_berry', 'net', 'antidote']),
    autumn: new Set(['wood', 'fence', 'hard_fence', 'chest']),
    winter: new Set(['torch', 'lamp', 'campfire', 'arrow']),
};

const SEASON_DEMAND: Record<SeasonId, ReadonlySet<string>> = {
    spring: new Set(['turnip', 'egg', 'large_egg', 'wild_herb', 'butterfly']),
    summer: new Set(['tomato', 'wild_berry', 'honey', 'health_potion', 'carp', 'perch']),
    autumn: new Set(['pumpkin', 'potato', 'red_mushroom', 'wood', 'boar_stew', 'vegetable_stew']),
    winter: new Set(['boar_meat', 'grilled_boar', 'hide', 'copper_bar', 'iron_bar', 'gold_bar', 'coal', 'stamina_tonic']),
};

const DAILY_HOT_POOL: readonly string[] = [
    'turnip', 'tomato', 'potato', 'pumpkin', 'egg', 'honey',
    'wild_herb', 'wild_berry', 'red_mushroom', 'wood', 'copper_bar',
    'boar_meat', 'hide', 'carp', 'perch', 'health_potion',
];

/** Baseline morning stock for NPC-supplied goods so each specialty shop starts the day with a small local supply. */
const MORNING_STOCK: Partial<Record<ShopId, Record<string, number>>> = {
    general:    { turnip: 2, egg: 2 },
    apothecary: { wild_herb: 3, wild_berry: 2, red_mushroom: 1 },
    carpenter:  { wood: 6, stone: 4 },
    hunter:     { boar_meat: 2, hide: 2, snake_skin: 2, fang: 1 },
    ranch:      { milk: 3, wool: 2, egg: 3 },
    pier:       { seashell: 4, coral: 2, pearl: 1 },
};

const MAX_NPC_STOCK = 25;

/** shopId -> (itemId -> remaining fresh NPC stock count). */
let npcStock: Record<string, Record<string, number>> = {};

function ensureMorningStock ()
{
    if (Object.keys(npcStock).length > 0) { return; }
    for (const [shopId, items] of Object.entries(MORNING_STOCK))
    {
        npcStock[shopId] = { ...items };
    }
}

/** Deterministic daily Hot Item that shops pay +35% for on `day`. */
export function dailyHotItem (day: number): string
{
    const idx = Math.abs((day * 7 + 3)) % DAILY_HOT_POOL.length;
    return DAILY_HOT_POOL[idx];
}

export interface PriceQuote
{
    price: number;
    base: number;
    tag: 'sale' | 'season_hot' | 'daily_hot' | null;
}

/** Current buy price for `itemId` on `day`, applying any seasonal sale discount. */
export function buyPriceFor (itemId: string, day: number): PriceQuote | null
{
    const item = getItem(itemId);
    if (!item?.buyPrice) { return null; }

    const season = seasonFor(day).id;
    if (SEASON_SALES[season].has(itemId))
    {
        const sale = Math.max(1, Math.floor(item.buyPrice * SEASON_SALE_RATE));
        return { price: sale, base: item.buyPrice, tag: 'sale' };
    }
    return { price: item.buyPrice, base: item.buyPrice, tag: null };
}

/** Current sell price for `itemId` on `day`, applying daily Hot Item (+35%) or seasonal demand (+25%). */
export function sellPriceFor (itemId: string, day: number): PriceQuote | null
{
    const item = getItem(itemId);
    if (!item?.sellPrice) { return null; }

    if (dailyHotItem(day) === itemId)
    {
        return { price: Math.round(item.sellPrice * DAILY_HOT_RATE), base: item.sellPrice, tag: 'daily_hot' };
    }
    const season = seasonFor(day).id;
    if (SEASON_DEMAND[season].has(itemId))
    {
        return { price: Math.round(item.sellPrice * SEASON_HOT_RATE), base: item.sellPrice, tag: 'season_hot' };
    }
    return { price: item.sellPrice, base: item.sellPrice, tag: null };
}

export interface ShopListing
{
    id: string;
    /** `null` = unlimited base supply; number >= 0 = limited fresh NPC-supplied stock. */
    stock: number | null;
}

export const economy = {
    /** Add fresh NPC-gathered/crafted/hunted/traded stock to a shop (capped at MAX_NPC_STOCK). */
    supply (shop: ShopId, itemId: string, count = 1)
    {
        if (count <= 0 || !getItem(itemId)?.buyPrice) { return; }
        ensureMorningStock();
        const bag = npcStock[shop] ?? (npcStock[shop] = {});
        bag[itemId] = Math.min(MAX_NPC_STOCK, (bag[itemId] ?? 0) + count);
    },

    /** Remaining limited NPC stock for `itemId` at `shop` (0 if none). */
    stockOf (shop: ShopId, itemId: string): number
    {
        ensureMorningStock();
        return npcStock[shop]?.[itemId] ?? 0;
    },

    /** Consume `count` from a shop's NPC-supplied stock. Returns false if insufficient. */
    consumeStock (shop: ShopId, itemId: string, count: number): boolean
    {
        ensureMorningStock();
        const have = npcStock[shop]?.[itemId] ?? 0;
        if (have < count) { return false; }
        npcStock[shop][itemId] = have - count;
        return true;
    },

    /**
     * Complete buy catalog for `shop`: base unlimited stock + fresh NPC-supplied items
     * (items already in base stock remain unlimited; NPC-only items carry their live count).
     */
    catalogFor (shop: ShopId): ShopListing[]
    {
        ensureMorningStock();
        const def = SHOPS[shop];
        const baseSet = new Set(def.stock);
        const list: ShopListing[] = [];

        // Show fresh NPC-supplied local goods at the top so the living village economy is front and center!
        const localPool = new Set<string>([
            ...(def.npcGoods ?? []),
            ...Object.keys(npcStock[shop] ?? {}),
        ]);
        for (const id of localPool)
        {
            if (baseSet.has(id) || !getItem(id)?.buyPrice) { continue; }
            const qty = npcStock[shop]?.[id] ?? 0;
            // Always list signature npcGoods (even if 0 -> Sold Out), or any traded item with qty > 0.
            if (qty > 0 || def.npcGoods?.includes(id))
            {
                list.push({ id, stock: qty });
            }
        }

        for (const id of def.stock)
        {
            list.push({ id, stock: null });
        }
        return list;
    },

    /** Overnight refresh: replenish baseline local supply without wiping fresh surplus below baseline. */
    newDay ()
    {
        npcStock = {};
        ensureMorningStock();
    },

    reset ()
    {
        npcStock = {};
        ensureMorningStock();
    },
};
