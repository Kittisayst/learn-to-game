import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { BEASTS } from '../src/game/beasts/species.ts';
import { COOKING } from '../src/game/items/cooking.ts';
import { OCEAN_FISH, pickFish } from '../src/game/items/fish.ts';
import { RECIPES } from '../src/game/items/recipes.ts';
import { SMELTING } from '../src/game/items/smelting.ts';
import { WEAPONS } from '../src/game/items/weapons.ts';
import { buffs } from '../src/game/state/buffs.ts';
import { equipment, GEAR, getGear } from '../src/game/state/equipment.ts';
import { forage } from '../src/game/state/forage.ts';
import { progress } from '../src/game/state/progress.ts';
import { social } from '../src/game/state/social.ts';
import { stats } from '../src/game/state/stats.ts';

describe('Equipment slots, Abyss Mine L3, and Beach & Pier', () =>
{
    beforeEach(() =>
    {
        social.reset();
        equipment.reset();
        buffs.clear();
        progress.reset();
    });

    it('equips, swaps, and unequips Boots & Rings cleanly with persistence in social flags', () =>
    {
        assert.equal(equipment.boots, null);
        assert.equal(equipment.ring, null);

        const first = equipment.equip('leather_boots');
        assert.equal(first.ok, true);
        assert.equal(first.previous, null);
        assert.equal(first.slot, 'boots');
        assert.equal(equipment.boots, 'leather_boots');

        const swap = equipment.equip('ocean_striders');
        assert.equal(swap.ok, true);
        assert.equal(swap.previous, 'leather_boots');
        assert.equal(equipment.boots, 'ocean_striders');

        const ring = equipment.equip('glow_ring');
        assert.equal(ring.ok, true);
        assert.equal(equipment.ring, 'glow_ring');
        assert.equal(equipment.glowRadius, GEAR.glow_ring.glow);

        // Non-gear items are rejected
        assert.equal(equipment.equip('turnip').ok, false);

        // Social flags preserve equipment across snapshot/restore
        const snap = social.snapshot();
        social.reset();
        assert.equal(equipment.boots, null);
        social.restore(snap.flags, snap.friends);
        assert.equal(equipment.boots, 'ocean_striders');
        assert.equal(equipment.ring, 'glow_ring');

        // Unequip clears the slot and returns removed id
        assert.equal(equipment.unequip('boots'), 'ocean_striders');
        assert.equal(equipment.boots, null);
        assert.equal(equipment.unequip('boots'), null);
    });

    it('propagates gear bonuses into stats (defense, walk speed, luck, attack, glow)', () =>
    {
        const baseWalk = stats.walkFactor;
        const baseLuck = stats.luckChance;
        const baseAttack = stats.attackFactor;
        const baseDamage = stats.damageFrom(30);

        equipment.equip('ocean_striders');
        equipment.equip('iridium_band');

        assert.ok(stats.walkFactor > baseWalk + 0.17);
        assert.ok(stats.luckChance > baseLuck + 0.09);
        assert.ok(stats.attackFactor > baseAttack + 0.19);
        assert.ok(stats.damageFrom(30) < baseDamage);
        assert.equal(equipment.glowRadius, getGear('iridium_band')!.glow);
    });

    it('provides ocean fish on beach and pond fish elsewhere', () =>
    {
        const oceanIds = new Set(OCEAN_FISH.map(f => f.item));
        const beachDay = pickFish(12 * 60, () => 0.1, 'beach');
        const beachNight = pickFish(19 * 60, () => 0.99, 'beach');
        assert.ok(oceanIds.has(beachDay.item));
        assert.ok(oceanIds.has(beachNight.item));

        const pondDay = pickFish(12 * 60, () => 0.1, 'forest');
        assert.ok(!oceanIds.has(pondDay.item));
    });

    it('spawns beach sand forageables (seashell, coral, pearl) and abyss cave forageables', () =>
    {
        const candidates = Array.from({ length: 40 }, (_, i) => ({ x: 4 + (i % 10), y: 4 + Math.floor(i / 10) }));
        const beachSpots = forage.spotsFor('beach', 3, false, candidates, 'summer');
        assert.ok(beachSpots.length >= 4);
        assert.ok(beachSpots.every(s => ['seashell', 'coral', 'pearl'].includes(s.item)));

        const abyssSpots = forage.spotsFor('mine_abyss', 3, false, candidates, 'spring');
        assert.ok(abyssSpots.length >= 3);
        assert.ok(abyssSpots.every(s => ['glow_mushroom', 'cave_root'].includes(s.item)));
    });

    it('defines Iridium Bar smelting, Iridium Sword crafting, Obsidian Golem Boss, and Seafood cooking', () =>
    {
        assert.ok(SMELTING.some(r => r.item === 'iridium_bar'));
        assert.ok(RECIPES.some(r => r.item === 'iridium_sword'));
        assert.ok(WEAPONS.iridium_sword.damage > WEAPONS.iron_sword.damage);

        const boss = BEASTS.obsidian_golem;
        assert.equal(boss.boss, true);
        assert.ok(boss.health >= 360);
        assert.ok(boss.drops.some(d => d.item === 'iridium_band'));

        assert.ok(COOKING.some(r => r.item === 'seafood_platter'));
        assert.ok(COOKING.some(r => r.item === 'lobster_bisque'));
    });
});
