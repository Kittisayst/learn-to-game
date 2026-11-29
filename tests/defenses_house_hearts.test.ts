import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { claimHeartEvent, HEART_EVENTS, pendingHeartEvent } from '../src/game/dialogue/heartEvents.ts';
import { COOKING } from '../src/game/items/cooking.ts';
import { getItem } from '../src/game/items/items.ts';
import { RECIPES } from '../src/game/items/recipes.ts';
import { NPCS } from '../src/game/npcs/npcs.ts';
import { GUARD_TIERS, guardUpgrades } from '../src/game/state/guardUpgrades.ts';
import { hotbar } from '../src/game/state/hotbar.ts';
import { house, HOUSE_UPGRADE_COST } from '../src/game/state/house.ts';
import { social } from '../src/game/state/social.ts';
import { wallet } from '../src/game/state/wallet.ts';
import { resolveAction } from '../src/game/systems/Farming.ts';

describe('Village Defenses, Guard Armory, House Lv 2 Kitchen & Villager Heart Events', () =>
{
    beforeEach(() =>
    {
        social.reset();
        hotbar.reset();
        wallet.reset();
        guardUpgrades.reset();
        house.reset();
    });

    it('crafts Arrow Watchtower & Spike Barricade using Goblin Tooth loot', () =>
    {
        const wt = RECIPES.find(r => r.item === 'watchtower');
        const sb = RECIPES.find(r => r.item === 'spike_barricade');
        assert.ok(wt && wt.needs.goblin_tooth >= 1);
        assert.ok(sb && sb.needs.goblin_tooth >= 1);
        assert.equal(getItem('watchtower')?.kind, 'placeable');
        assert.equal(getItem('spike_barricade')?.kind, 'placeable');
    });

    it('upgrades Village Guard Armory through Iron, Gold, and Iridium Vanguard tiers with persistence', () =>
    {
        assert.equal(guardUpgrades.tier, 0);
        assert.equal(guardUpgrades.current.maxHp, 120);
        assert.equal(guardUpgrades.buy().ok, false);

        wallet.earn(10_000);
        hotbar.add('iron_bar', 5);
        hotbar.add('goblin_tooth', 4);
        assert.equal(guardUpgrades.buy().ok, true);
        assert.equal(guardUpgrades.tier, 1);
        assert.equal(guardUpgrades.current.name, 'Iron Guard');
        assert.equal(guardUpgrades.current.damage, 25);

        hotbar.add('gold_bar', 5);
        hotbar.add('goblin_banner', 3);
        hotbar.add('iridium_bar', 3);
        assert.equal(guardUpgrades.buy().ok, true);
        assert.equal(guardUpgrades.tier, 2);
        assert.equal(guardUpgrades.buy().ok, true);
        assert.equal(guardUpgrades.tier, 3);
        assert.equal(guardUpgrades.current.name, 'Iridium Vanguard');
        assert.equal(guardUpgrades.next, null);
        assert.equal(GUARD_TIERS.length, 4);

        // Persists across social snapshot/restore
        const snap = social.snapshot();
        social.reset();
        assert.equal(guardUpgrades.tier, 0);
        social.restore(snap.flags, snap.friends);
        assert.equal(guardUpgrades.tier, 3);
    });

    it('upgrades Farmhouse from Lv 1 to Lv 2 with Indoor Kitchen stove & gourmet dishes', () =>
    {
        assert.equal(house.level, 1);
        assert.equal(house.mapName, 'house');
        assert.equal(house.upgrade().ok, false);

        wallet.earn(HOUSE_UPGRADE_COST.money);
        hotbar.add('wood', HOUSE_UPGRADE_COST.needs.wood);
        hotbar.add('stone', HOUSE_UPGRADE_COST.needs.stone);
        const res = house.upgrade();
        assert.equal(res.ok, true);
        assert.equal(house.level, 2);
        assert.equal(house.mapName, 'house_lv2');

        // Kitchen stove resolves to `kitchen` action
        const outcome = resolveAction(undefined, {
            ground: 'wood_floor', objects: null, tillable: false, soil: null, crop: null,
            placed: null, canPlace: false, ownBed: true, npc: null, resource: null,
            hen: false, coop: false, service: null, stove: true, water: false,
        });
        assert.equal(outcome.effect, 'kitchen');

        assert.ok(COOKING.some(r => r.item === 'golden_cheese_tart'));
        assert.ok(COOKING.some(r => r.item === 'royal_feast'));
    });

    it('provides 2-Heart and 4-Heart Events with valid item/gold gifts for every single villager', () =>
    {
        for (const npc of Object.values(NPCS))
        {
            const events = HEART_EVENTS.filter(e => e.npc === npc.id);
            assert.equal(events.length, 2, `${npc.id} should have 2 heart events`);
            for (const ev of events)
            {
                if (ev.reward.item) { assert.ok(getItem(ev.reward.item), `Invalid reward item ${ev.reward.item}`); }
            }
        }

        // Mali reaches 2 Hearts (4 pts) -> triggers event & delivers Pumpkin Seeds once
        assert.equal(pendingHeartEvent('mali'), null);
        social.addFriendship('mali', 4);
        const ev2 = pendingHeartEvent('mali');
        assert.ok(ev2 && ev2.hearts === 2);
        claimHeartEvent(ev2);
        assert.equal(hotbar.count('pumpkin_seeds'), 4);
        assert.equal(pendingHeartEvent('mali'), null);

        // Mali reaches 4 Hearts (8 pts) -> triggers 2nd event & delivers Golden Cheese Tart + 200g
        const beforeGold = wallet.money;
        social.addFriendship('mali', 4);
        const ev4 = pendingHeartEvent('mali');
        assert.ok(ev4 && ev4.hearts === 4);
        claimHeartEvent(ev4);
        assert.equal(hotbar.count('golden_cheese_tart'), 1);
        assert.equal(wallet.money, beforeGold + 200);
        assert.equal(pendingHeartEvent('mali'), null);
    });
});
