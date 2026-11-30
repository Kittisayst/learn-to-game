import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import {
    BRANCH_ORDER,
    ITEM_SKILL_GATE,
    nodesInBranch,
    SKILL_BY_ID,
    SKILL_NODES,
} from '../src/game/skills/skillTree.ts';
import { equipment } from '../src/game/state/equipment.ts';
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
}

describe('Combat Skill Tree & Skill-Gated Equipment', () =>
{
    beforeEach(resetAll);

    it('defines 3 branches × 4 tiers with valid prerequisite chains', () =>
    {
        assert.equal(BRANCH_ORDER.length, 3);
        assert.equal(SKILL_NODES.length, 12);

        for (const branch of BRANCH_ORDER)
        {
            const nodes = nodesInBranch(branch);
            assert.equal(nodes.length, 4);
            assert.deepEqual(nodes.map(n => n.tier), [1, 2, 3, 4]);
            assert.equal(nodes[0].requires, null);
            assert.equal(nodes[1].requires, nodes[0].id);
            assert.equal(nodes[2].requires, nodes[1].id);
            assert.equal(nodes[3].requires, nodes[2].id);
            assert.ok(nodes[1].active, `${branch} T2 must grant an Active [V] skill`);
        }

        // Key gated items are registered in the matrix
        assert.equal(ITEM_SKILL_GATE.sword, 'sword_mastery');
        assert.equal(ITEM_SKILL_GATE.bow, 'marksman_basics');
        assert.equal(ITEM_SKILL_GATE.watchtower, 'siege_architect');
        assert.equal(ITEM_SKILL_GATE.quality_sprinkler, 'warden_craft');
    });

    it('starts with 1 starter SP, scales with level-ups, and awards milestone SP once', () =>
    {
        assert.equal(progress.level, 1);
        assert.equal(skills.totalPoints, STARTER_SKILL_POINTS);
        assert.equal(skills.availablePoints, STARTER_SKILL_POINTS);

        // Level up to Lv 3 (+2 SP)
        growth.gain(500);
        assert.ok(progress.level >= 3);
        assert.equal(skills.totalPoints, STARTER_SKILL_POINTS + (progress.level - 1));

        // Milestone bonus SP is idempotent
        assert.equal(skills.awardMilestone('slime_king'), true);
        assert.equal(skills.awardMilestone('slime_king'), false);
        assert.equal(skills.bonusPoints, 1);
        assert.equal(skills.totalPoints, STARTER_SKILL_POINTS + (progress.level - 1) + 1);
    });

    it('enforces prerequisites and SP budget when unlocking skills', () =>
    {
        // Cannot jump straight to Tier 2 without Tier 1
        const badOrder = skills.unlock('whirlwind_slash');
        assert.equal(badOrder.ok, false);
        assert.match(badOrder.message, /Requires Blade Initiate/);

        // Unlock Tier 1 with starter 1 SP
        const t1 = skills.unlock('sword_mastery');
        assert.equal(t1.ok, true);
        assert.equal(skills.availablePoints, 0);

        // Cannot unlock Tier 2 with 0 SP remaining
        const noSp = skills.unlock('whirlwind_slash');
        assert.equal(noSp.ok, false);
        assert.match(noSp.message, /Need 1 SP/);

        // Grant +1 SP via milestone -> now unlocks T2 and auto-equips Whirlwind on [V]
        skills.awardMilestone('raid_clear');
        const t2 = skills.unlock('whirlwind_slash');
        assert.equal(t2.ok, true);
        assert.equal(skills.activeSkillId, 'whirlwind_slash');
    });

    it('gates advanced weapons/tools/gear while keeping starter tools & spear unlocked', () =>
    {
        // Starter farming tools & Wooden Spear are never locked
        for (const freeItem of ['hoe', 'axe', 'pickaxe', 'watering_can', 'rod', 'spear', 'wooden_club'])
        {
            assert.equal(skills.canUseItem(freeItem), true, `${freeItem} should be usable from Lv 1`);
            assert.equal(skills.gateReason(freeItem), null);
        }

        // Advanced weapons/gear/turrets are locked initially
        assert.equal(skills.canUseItem('sword'), false);
        assert.match(skills.gateReason('sword') ?? '', /Blade Initiate/);
        assert.equal(skills.canUseItem('bow'), false);
        assert.equal(skills.canUseItem('spike_barricade'), false);
        assert.equal(skills.canUseItem('quality_sprinkler'), false);
        assert.equal(skills.canUpgradeToolTo(1), true);
        assert.equal(skills.canUpgradeToolTo(2), true);
        assert.equal(skills.canUpgradeToolTo(3), false);

        // Unlocking Blade Initiate immediately unlocks Sword & Iron Sword
        assert.equal(skills.unlock('sword_mastery').ok, true);
        assert.equal(skills.canUseItem('sword'), true);
        assert.equal(skills.canUseItem('iron_sword'), true);
        assert.equal(skills.canUseItem('iridium_sword'), false);
    });

    it('supports switching [V] active skills and ticking/reducing cooldowns', () =>
    {
        growth.gain(2000); // Plenty of SP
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
        growth.gain(5000);
        const baselineSwings = stats.fewerSwings;
        const baselineIncoming = stats.damageFrom(30);

        // Unlock entire Artificer branch (+4 DEF, Gold Tools, Watchtower, Iridium Band, -1 gather swing)
        assert.equal(skills.unlock('warden_craft').ok, true);
        assert.equal(skills.unlock('aegis_pulse').ok, true);
        assert.equal(skills.unlock('siege_architect').ok, true);
        assert.equal(skills.unlock('arcane_alchemist').ok, true);

        assert.equal(skills.canUpgradeToolTo(3), true);
        assert.equal(stats.fewerSwings, baselineSwings + 1);
        assert.ok(stats.damageFrom(30) < baselineIncoming, '+4 DEF should reduce incoming damage');
        assert.ok(stats.damageFrom(30) >= 1, 'defense should never reduce damage below 1');

        // Equip skill-gated Iridium Band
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
        assert.equal(skills.canUpgradeToolTo(3), false);

        // Modifiers return to exact baseline without drift
        assert.equal(equipment.get('ring'), null);
        assert.equal(hotbar.count('iridium_band'), 1);
        assert.equal(stats.fewerSwings, baselineSwings);
        assert.equal(stats.damageFrom(30), baselineIncoming);
    });
});
