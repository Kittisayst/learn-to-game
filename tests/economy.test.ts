import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getItem, ITEMS } from '../src/game/items/items.ts';
import { NPC_SHOP, SHOPS, type ShopId } from '../src/game/items/shops.ts';
import { buyPriceFor, dailyHotItem, economy, sellPriceFor } from '../src/game/state/economy.ts';
import { DAYS_PER_SEASON } from '../src/game/state/seasons.ts';

describe('NPC specialty shops & dynamic village economy', () =>
{
    it('every shop base item and NPC local good has a valid buyPrice', () =>
    {
        for (const [shopId, def] of Object.entries(SHOPS))
        {
            for (const id of [...def.stock, ...(def.npcGoods ?? [])])
            {
                const item = getItem(id);
                assert.ok(item, `${shopId} references unknown item "${id}"`);
                assert.ok(item.buyPrice && item.buyPrice > 0, `${shopId} item "${id}" needs a buyPrice`);
            }
        }
        assert.equal(NPC_SHOP.dao, 'general');
        assert.equal(NPC_SHOP.somsi, 'apothecary');
        assert.equal(NPC_SHOP.boun, 'carpenter');
        assert.equal(NPC_SHOP.kaeo, 'hunter');
    });

    it('never allows an infinite-gold buy/sell exploit across any season or daily hot bonus', () =>
    {
        // Check across an entire 4-season year (56 days) so every season + every daily hot item is tested.
        for (let day = 1; day <= DAYS_PER_SEASON * 4; day++)
        {
            for (const item of Object.values(ITEMS))
            {
                if (!item.buyPrice || !item.sellPrice) { continue; }
                const buy = buyPriceFor(item.id, day)!;
                const sell = sellPriceFor(item.id, day)!;
                assert.ok(
                    buy.price > sell.price,
                    `Arbitrage on day ${day} for ${item.id}: buy=${buy.price} <= sell=${sell.price}`
                );
            }
        }
    });

    it('tracks live NPC stock supply, consumption, and overnight baseline restock', () =>
    {
        economy.reset();
        const startWood = economy.stockOf('carpenter', 'wood');
        assert.ok(startWood > 0);

        economy.supply('carpenter', 'wood', 3);
        assert.equal(economy.stockOf('carpenter', 'wood'), startWood + 3);

        assert.equal(economy.consumeStock('carpenter', 'wood', 2), true);
        assert.equal(economy.stockOf('carpenter', 'wood'), startWood + 1);
        assert.equal(economy.consumeStock('carpenter', 'wood', 999), false);

        // Fresh NPC-supplied goods appear at the top of the catalog with limited stock, base goods are unlimited (null)
        const catalog = economy.catalogFor('carpenter');
        const woodEntry = catalog.find(c => c.id === 'wood');
        const fenceEntry = catalog.find(c => c.id === 'fence');
        assert.equal(woodEntry?.stock, startWood + 1);
        assert.equal(fenceEntry?.stock, null);

        // Somsi foraging adds wild herbs to her Apothecary shop; overnight resets to morning baseline
        economy.supply('apothecary', 'moonflower', 2);
        assert.equal(economy.stockOf('apothecary', 'moonflower'), 2);
        economy.newDay();
        assert.equal(economy.stockOf('apothecary', 'moonflower'), 0);
        assert.ok(economy.stockOf('apothecary', 'wild_herb') > 0);
    });

    it('applies seasonal discounts (-15%), seasonal demand (+25%), and daily Hot Item (+35%)', () =>
    {
        // Day 1 is Spring: wild_herb is on seasonal sale (-15%)
        const springHerb = buyPriceFor('wild_herb', 1)!;
        assert.equal(springHerb.tag, 'sale');
        assert.ok(springHerb.price < springHerb.base);

        // Winter (day = DAYS_PER_SEASON * 3 + 1): boar_meat is seasonally in demand (+25% or +35% if daily hot)
        const winterDay = DAYS_PER_SEASON * 3 + 1;
        const winterMeat = sellPriceFor('boar_meat', winterDay)!;
        assert.ok(winterMeat.tag === 'season_hot' || winterMeat.tag === 'daily_hot');
        assert.ok(winterMeat.price > winterMeat.base);

        // Daily hot item gets +35% sell bonus
        const hotId = dailyHotItem(4);
        const hotSell = sellPriceFor(hotId, 4)!;
        assert.equal(hotSell.tag, 'daily_hot');
        assert.equal(hotSell.price, Math.round(hotSell.base * 1.35));

        // Ensure all 7 shop ids produce non-empty catalogs
        (['farm', 'general', 'apothecary', 'carpenter', 'hunter', 'ranch', 'pier'] as ShopId[]).forEach(shop =>
        {
            assert.ok(economy.catalogFor(shop).length > 0);
        });
    });
});
