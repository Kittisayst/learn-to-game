import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { ALCHEMY } from '../src/game/items/alchemy.ts';
import { CHEESE_RECIPES, LOOM_RECIPES } from '../src/game/items/artisan.ts';
import { COOKING } from '../src/game/items/cooking.ts';
import { RECIPES } from '../src/game/items/recipes.ts';
import { SMELTING } from '../src/game/items/smelting.ts';
import {
    BRANCH_ORDER,
    BUFF_SKILLS,
    ITEM_SKILL_GATE,
    SKILL_BY_ID,
    SKILL_NODES,
    TOOL_TIER_SKILL_ID,
    upstreamNodes,
    type SkillId,
} from '../src/game/skills/skillTree.ts';
import { buffs } from '../src/game/state/buffs.ts';
import { equipment, GEAR } from '../src/game/state/equipment.ts';
import { growth } from '../src/game/state/growth.ts';
import { hotbar } from '../src/game/state/hotbar.ts';
import { progress } from '../src/game/state/progress.ts';
import { RESPEC_COST, skills, STARTER_SKILL_POINTS } from '../src/game/state/skills.ts';
import { social } from '../src/game/state/social.ts';
import { stats } from '../src/game/state/stats.ts';
import { wallet } from '../src/game/state/wallet.ts';

function resetAll ()
{
    progress.reset();
    social.reset();
    equipment.reset();
    hotbar.reset();
    wallet.reset();
    skills.reset();
    buffs.clear();
}

describe('Unified DAG Skill & Tech Tree & 100% Item Gating', () =>
{
    beforeEach(resetAll);

    it('defines a valid acyclic 26-node DAG across 7 cols × 8 rows with strictly downward edges', () =>
    {
        assert.equal(BRANCH_ORDER.length, 3);
        assert.equal(SKILL_NODES.length, 26);

        const coords = new Set<string>();
        const roots = SKILL_NODES.filter(n => n.requires.length === 0);
        assert.equal(roots.length, 3, 'Must have 3 Row-0 root nodes');

        for (const node of SKILL_NODES)
        {
            assert.ok(node.col >= 0 && node.col <= 6, `${node.id} col out of bounds`);
            assert.ok(node.row >= 0 && node.row <= 7, `${node.id} row out of bounds`);
            const key = `${node.col},${node.row}`;
            assert.equal(coords.has(key), false, `Duplicate DAG grid coordinate ${key} for ${node.id}`);
            coords.add(key);

            for (const parentId of node.requires)
            {
                const parent = SKILL_BY_ID[parentId];
                assert.ok(parent, `${node.id} references unknown prerequisite ${parentId}`);
                assert.ok(parent.row < node.row, `${node.id} prerequisite ${parentId} must be in an upper row`);
            }
        }

        // Verify DFS acyclicity & every non-root node reaches a root
        for (const node of SKILL_NODES)
        {
            const ancestors = upstreamNodes(node.id);
            assert.equal(ancestors.has(node.id), false, `Cycle detected at ${node.id}`);
            if (node.requires.length > 0)
            {
                const hasRoot = [...ancestors].some(id => SKILL_BY_ID[id].requires.length === 0);
                assert.equal(hasRoot, true, `${node.id} must be reachable from a root node`);
            }
        }
    });

    it('gates 100% of craftable recipes, smelting, cooking, alchemy, artisan items, gear, sword, net & tool tiers', () =>
    {
        const allCraftableIds = new Set<string>([
            ...RECIPES.map(r => r.item),
            ...SMELTING.map(r => r.item),
            ...ALCHEMY.map(r => r.item),
            ...COOKING.map(r => r.item),
            ...CHEESE_RECIPES.map(r => r.item),
            ...LOOM_RECIPES.map(r => r.item),
            ...Object.keys(GEAR),
            'sword',
            'net',
        ]);

        for (const id of allCraftableIds)
        {
            assert.ok(ITEM_SKILL_GATE[id], `Item "${id}" must be gated by a node in SKILL_NODES`);
            assert.equal(skills.canUseItem(id), false, `Item "${id}" should start locked at Lv 1`);
            assert.ok(skills.gateReason(id), `Item "${id}" should report a clear lock reason`);
        }

        // All 3 Blacksmith tool upgrade tiers (Copper Lv 1, Iron Lv 2, Gold Lv 3) are gated
        assert.equal(TOOL_TIER_SKILL_ID[1], 'copper_smelting');
        assert.equal(TOOL_TIER_SKILL_ID[2], 'iron_forging');
        assert.equal(TOOL_TIER_SKILL_ID[3], 'siege_architect');
        assert.equal(skills.canUpgradeToolTo(1), false);
        assert.equal(skills.canUpgradeToolTo(2), false);
        assert.equal(skills.canUpgradeToolTo(3), false);

        // Starter farming/gathering tools & raw crops remain unlocked at Lv 1 (zero softlocks)
        for (const starter of ['hoe', 'watering_can', 'axe', 'pickaxe', 'scythe', 'fishing_rod', 'wood', 'stone', 'turnip', 'berry'])
        {
            assert.equal(skills.canUseItem(starter), true, `Starter item "${starter}" must stay unlocked at Lv 1`);
            assert.equal(skills.gateReason(starter), null);
        }
    });

    it('starts with 2 starter SP, scales with level-ups, and awards milestone SP once', () =>
    {
        assert.equal(progress.level, 1);
        assert.equal(STARTER_SKILL_POINTS, 2);
        assert.equal(skills.totalPoints, STARTER_SKILL_POINTS);
        assert.equal(skills.availablePoints, STARTER_SKILL_POINTS);

        growth.gain(500);
        assert.ok(progress.level >= 3);
        assert.equal(skills.totalPoints, STARTER_SKILL_POINTS + (progress.level - 1));

        // Milestone bonus SP is idempotent
        assert.equal(skills.awardMilestone('slime_king'), true);
        assert.equal(skills.awardMilestone('slime_king'), false);
        assert.equal(skills.bonusPoints, 1);
        assert.equal(skills.totalPoints, STARTER_SKILL_POINTS + (progress.level - 1) + 1);
    });

    it('supports OR-gate multi-parent unlocking and enforces SP budget', () =>
    {
        // Cannot unlock copper_smelting without either woodcraft_camp OR sword_mastery
        const blocked = skills.unlock('copper_smelting');
        assert.equal(blocked.ok, false);
        assert.match(blocked.message, /Requires/);

        // Path A: unlock via woodcraft_camp (uses 1 of 2 starter SP)
        assert.equal(skills.unlock('woodcraft_camp').ok, true);
        assert.equal(skills.canUseItem('campfire'), true);
        assert.equal(skills.canUseItem('chest'), true);
        assert.equal(skills.availablePoints, 1);

        // Now copper_smelting is unlockable via OR-gate (even without sword_mastery!)
        assert.equal(skills.unlock('copper_smelting').ok, true);
        assert.equal(skills.canUseItem('furnace'), true);
        assert.equal(skills.canUseItem('copper_bar'), true);
        assert.equal(skills.canUpgradeToolTo(1), true);
        assert.equal(skills.canUpgradeToolTo(2), false);
        assert.equal(skills.availablePoints, 0);

        // Cannot unlock next node with 0 SP remaining
        const noSp = skills.unlock('stone_builder');
        assert.equal(noSp.ok, false);
        assert.match(noSp.message, /Need 1 SP/);

        // Verify Path B on a fresh state: copper_smelting also unlocks via sword_mastery alone
        resetAll();
        assert.equal(skills.unlock('sword_mastery').ok, true);
        assert.equal(skills.canUseItem('sword'), true);
        assert.equal(skills.canUseItem('spear'), true);
        assert.equal(skills.unlock('copper_smelting').ok, true);
    });

    it('supports switching [V] active skills and ticking/reducing cooldowns', () =>
    {
        growth.gain(6000);
        assert.equal(skills.unlock('sword_mastery').ok, true);
        assert.equal(skills.unlock('whirlwind_slash').ok, true);
        assert.equal(skills.unlock('marksman_basics').ok, true);
        assert.equal(skills.unlock('twin_volley').ok, true);

        // First active unlocked stays equipped until explicitly switched
        assert.equal(skills.activeSkillId, 'whirlwind_slash');
        assert.equal(skills.startActiveCooldown(), true);
        assert.equal(skills.cooldownRemainingMs, SKILL_BY_ID.whirlwind_slash.active!.cooldownMs);

        // Cannot re-trigger while cooling down
        assert.equal(skills.startActiveCooldown(), false);

        // Tick & reduce cooldown
        skills.tick(3000);
        skills.reduceCooldown(2500);
        assert.equal(skills.cooldownRemainingMs, 2500);

        // Switching active skill clears cooldown and equips the new active
        assert.equal(skills.equipActive('twin_volley'), true);
        assert.equal(skills.activeSkillId, 'twin_volley');
        assert.equal(skills.cooldownRemainingMs, 0);
    });

    it('respecs for 250g, refunds all SP, reverts stat modifiers, and unequips newly-locked gear', () =>
    {
        growth.gain(20000);
        const baselineSwings = stats.fewerSwings;
        const baselineIncoming = stats.damageFrom(30);

        // Walk DAG down Artificer & Endgame path to Grand Alchemist + Iridium Band
        const path: SkillId[] = [
            'woodcraft_camp',
            'stone_builder',
            'warden_craft',
            'aegis_pulse',
            'siege_architect',
            'iridium_smelting',
            'arcane_alchemist',
            'copper_smelting',
            'iron_forging',
            'iridium_edge',
            'arcane_jeweler',
        ];
        for (const id of path)
        {
            const res = skills.unlock(id);
            assert.equal(res.ok, true, `Expected ${id} to unlock: ${res.message}`);
        }

        assert.equal(skills.canUpgradeToolTo(1), true);
        assert.equal(skills.canUpgradeToolTo(2), true);
        assert.equal(skills.canUpgradeToolTo(3), true);
        assert.equal(stats.fewerSwings, baselineSwings + 1);
        assert.ok(stats.damageFrom(30) < baselineIncoming, '+4 DEF should reduce incoming damage');
        assert.ok(stats.damageFrom(30) >= 1, 'defense should never reduce damage below 1');

        // Equip skill-gated Iridium Band
        assert.equal(skills.canUseItem('iridium_band'), true);
        equipment.equip('iridium_band');
        assert.equal(equipment.get('ring'), 'iridium_band');

        // Respec fails if not enough gold
        wallet.earn(-wallet.money);
        const broke = skills.respec();
        assert.equal(broke.ok, false);

        // Earn RESPEC_COST gold -> respec succeeds, refunds SP, reverts stats, unequips Iridium Band to bag
        wallet.earn(RESPEC_COST);
        const res = skills.respec();
        assert.equal(res.ok, true);
        assert.equal(wallet.money, 0);
        assert.equal(skills.spentPoints, 0);
        assert.equal(skills.availablePoints, skills.totalPoints);
        assert.equal(skills.activeSkillId, null);
        assert.equal(skills.canUpgradeToolTo(1), false);
        assert.equal(skills.canUpgradeToolTo(3), false);

        // Modifiers return to exact baseline without drift
        assert.equal(equipment.get('ring'), null);
        assert.equal(hotbar.count('iridium_band'), 1);
        assert.equal(stats.fewerSwings, baselineSwings);
        assert.equal(stats.damageFrom(30), baselineIncoming);
    });

    it('locks [B] Inner Focus at Lv 1 until unlocked in the Skill Tree, then upgrades to Row-5 Power Buffs', () =>
    {
        // Lv 1 starts with NO Power Buff unlocked (pure fundamentals)
        assert.equal(skills.activeBuffSkillId, null);
        assert.equal(skills.activeBuffSkillDef, null);
        assert.equal(skills.canUseBuff('focus_aura'), false);
        assert.equal(skills.canUseBuff('crimson_berserk'), false);
        assert.equal(skills.equipBuff('focus_aura'), false);
        assert.equal(skills.startBuffCooldown(), false);

        // Unlock DAG path to Inner Focus (Row 3, Col 3) -> awakens & equips focus_aura on [B]
        growth.gain(15000);
        for (const id of ['sword_mastery', 'whirlwind_slash', 'inner_focus'] as const)
        {
            assert.equal(skills.unlock(id).ok, true, `Failed to unlock ${id}`);
        }
        assert.equal(skills.canUseBuff('focus_aura'), true);
        assert.equal(skills.activeBuffSkillId, 'focus_aura');

        // Unlock DAG path to Crimson Berserk -> auto-upgrades [B] from Inner Focus to Crimson Berserk
        for (const id of ['copper_smelting', 'iron_forging', 'iridium_edge'] as const)
        {
            assert.equal(skills.unlock(id).ok, true, `Failed to unlock ${id}`);
        }
        assert.equal(skills.activeBuffSkillId, 'crimson_berserk');

        // Start [B] cooldown and verify tick
        assert.equal(skills.startBuffCooldown(), true);
        assert.equal(skills.buffCooldownRemainingMs, BUFF_SKILLS.crimson_berserk.cooldownMs);
        assert.equal(skills.startBuffCooldown(), false);
        skills.tick(4000);
        assert.equal(skills.buffCooldownRemainingMs, BUFF_SKILLS.crimson_berserk.cooldownMs - 4000);

        // Unlock DAG path to Solar Aegis -> switch [B] to Solar Aegis (clears CD)
        assert.equal(skills.unlock('aegis_pulse').ok, true);
        assert.equal(skills.unlock('siege_architect').ok, true);
        assert.equal(skills.equipBuff('solar_aegis'), true);
        assert.equal(skills.activeBuffSkillId, 'solar_aegis');
        assert.equal(skills.buffCooldownRemainingMs, 0);

        // Respec clears [B] back to null (locked)
        wallet.earn(RESPEC_COST);
        assert.equal(skills.respec().ok, true);
        assert.equal(skills.activeBuffSkillId, null);
        assert.equal(skills.canUseBuff('focus_aura'), false);
    });

    it('applies pure Power Buff stat modifiers, caps kill extensions, and reverts cleanly on expiry', () =>
    {
        const baseAtk = stats.attackFactor;
        const baseWalk = stats.walkFactor;
        const baseIncoming = stats.damageFrom(40);

        // Crimson Berserk boosts ATK (+40%), swing speed (-25% CD), and Move Speed (+20%)
        buffs.apply('crimson_berserk', 10000);
        assert.equal(buffs.activePowerBuff?.kind, 'crimson_berserk');
        assert.ok(Math.abs(stats.attackFactor - baseAtk * 1.4) < 0.001);
        assert.equal(buffs.attackCooldownFactor, 0.75);
        assert.ok(stats.walkFactor > baseWalk);

        // Kill extension caps cleanly at +5000ms total bonus
        assert.equal(buffs.extend('crimson_berserk', 2500, 5000), true);
        assert.equal(buffs.extend('crimson_berserk', 2500, 5000), true);
        assert.equal(buffs.extend('crimson_berserk', 2500, 5000), false);
        assert.equal(buffs.remaining('crimson_berserk'), 15000);

        // Applying Solar Aegis replaces Crimson Berserk while keeping potions stackable
        buffs.apply('ironbark', 8000);
        buffs.apply('solar_aegis', 12000);
        assert.equal(buffs.has('crimson_berserk'), false);
        assert.equal(buffs.has('ironbark'), true);
        assert.equal(buffs.defenseBonus, 16); // +4 Ironbark + 12 Solar Aegis
        assert.equal(buffs.towerDamageFactor, 1.35);
        assert.ok(stats.damageFrom(40) < baseIncoming);

        // Tempest Focus boosts crit & halves dodge cooldown
        buffs.apply('tempest_focus', 10000);
        assert.equal(buffs.critBonus, 0.35);
        assert.equal(buffs.dodgeCooldownFactor, 0.5);

        // Tick past expiry -> every stat returns to exact baseline
        buffs.tick(20000);
        assert.equal(buffs.activePowerBuff, null);
        assert.equal(stats.attackFactor, baseAtk);
        assert.equal(stats.walkFactor, baseWalk);
        assert.equal(stats.damageFrom(40), baseIncoming);
        assert.equal(buffs.critBonus, 0);
        assert.equal(buffs.dodgeCooldownFactor, 1);
    });
});
