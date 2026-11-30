// Player Combat Skill Tree state, Skill Points (SP), Respec, Active Skill [V] cooldowns & Skill-Gated Item checks.
// Pure (no Phaser) so Node tests verify all progression & balance rules. Persisted in `social.flags`.
import {
    BUFF_SKILLS,
    GOLD_TOOL_SKILL_ID,
    ITEM_SKILL_GATE,
    SKILL_BY_ID,
    SKILL_NODES,
    TOOL_TIER_SKILL_ID,
    type ActiveSkillId,
    type BuffSkillDef,
    type BuffSkillId,
    type SkillId,
    type SkillNodeDef,
} from '../skills/skillTree.ts';
import { buffs } from './buffs.ts';
import { equipment, type EquipSlot } from './equipment.ts';
import { hotbar } from './hotbar.ts';
import { progress } from './progress.ts';
import { social } from './social.ts';
import { wallet } from './wallet.ts';

export const STARTER_SKILL_POINTS = 2;
export const RESPEC_COST = 250;

const PREFIX = 'skill:';
const ACTIVE_PREFIX = 'skill_active:';
const BUFF_PREFIX = 'skill_buff:';
const BONUS_PREFIX = 'skill_bonus:';

type Listener = () => void;
const listeners = new Set<Listener>();
let cooldownMs = 0;
let buffCooldownMs = 0;

function emit ()
{
    listeners.forEach(fn => fn());
}

function readUnlocked (): Set<SkillId>
{
    const set = new Set<SkillId>();
    for (const flag of social.snapshot().flags)
    {
        if (!flag.startsWith(PREFIX)) { continue; }
        const id = flag.slice(PREFIX.length) as SkillId;
        if (id in SKILL_BY_ID) { set.add(id); }
    }
    return set;
}

function readBonusCount (): number
{
    let count = 0;
    for (const flag of social.snapshot().flags)
    {
        if (flag.startsWith(BONUS_PREFIX)) { count++; }
    }
    return count;
}

function readActive (): ActiveSkillId | null
{
    const unlocked = readUnlocked();
    for (const flag of social.snapshot().flags)
    {
        if (!flag.startsWith(ACTIVE_PREFIX)) { continue; }
        const id = flag.slice(ACTIVE_PREFIX.length) as ActiveSkillId;
        if (unlocked.has(id) && SKILL_BY_ID[id]?.active) { return id; }
    }
    // Fallback: first unlocked active skill
    for (const node of SKILL_NODES)
    {
        if (node.active && unlocked.has(node.id)) { return node.active.id; }
    }
    return null;
}

function writeActive (id: ActiveSkillId | null)
{
    const snap = social.snapshot();
    const next = snap.flags.filter(f => !f.startsWith(ACTIVE_PREFIX));
    if (id) { next.push(`${ACTIVE_PREFIX}${id}`); }
    social.restore(next, snap.friends);
}

function readBuff (): BuffSkillId | null
{
    const unlocked = readUnlocked();
    for (const flag of social.snapshot().flags)
    {
        if (!flag.startsWith(BUFF_PREFIX)) { continue; }
        const id = flag.slice(BUFF_PREFIX.length) as BuffSkillId;
        const def = BUFF_SKILLS[id];
        if (def && (!def.requiresSkill || unlocked.has(def.requiresSkill)))
        {
            return id;
        }
    }
    // Fallback: first unlocked Power Buff node
    for (const node of SKILL_NODES)
    {
        if (node.buffSkill && unlocked.has(node.id)) { return node.buffSkill; }
    }
    return null;
}

function writeBuff (id: BuffSkillId | null)
{
    const snap = social.snapshot();
    const next = snap.flags.filter(f => !f.startsWith(BUFF_PREFIX));
    if (id) { next.push(`${BUFF_PREFIX}${id}`); }
    social.restore(next, snap.friends);
}

export const skills = {
    has (id: SkillId): boolean
    {
        return readUnlocked().has(id);
    },

    get unlockedIds (): SkillId[]
    {
        return [...readUnlocked()];
    },

    get bonusPoints (): number
    {
        return readBonusCount();
    },

    /** Total SP earned: 1 starter SP + 1 per level gained + milestone bonus SP. */
    get totalPoints (): number
    {
        return STARTER_SKILL_POINTS + Math.max(0, progress.level - 1) + readBonusCount();
    },

    get spentPoints (): number
    {
        let sum = 0;
        for (const id of readUnlocked()) { sum += SKILL_BY_ID[id].cost; }
        return sum;
    },

    get availablePoints (): number
    {
        return Math.max(0, this.totalPoints - this.spentPoints);
    },

    /** Grant +1 permanent bonus SP for a one-time milestone (e.g. 'slime_king', 'obsidian_golem', 'raid_clear'). */
    awardMilestone (key: string): boolean
    {
        const flag = `${BONUS_PREFIX}${key}`;
        if (social.hasFlag(flag)) { return false; }
        social.setFlag(flag);
        emit();
        return true;
    },

    canUnlock (id: SkillId): { ok: boolean; reason?: string }
    {
        const node = SKILL_BY_ID[id];
        if (!node) { return { ok: false, reason: 'Unknown skill' }; }
        if (this.has(id)) { return { ok: false, reason: 'Already unlocked' }; }
        if (node.requires.length > 0 && !node.requires.some(parent => this.has(parent)))
        {
            const names = node.requires.map(p => SKILL_BY_ID[p].name).join(' or ');
            return { ok: false, reason: `Requires ${names}` };
        }
        if (this.availablePoints < node.cost)
        {
            return { ok: false, reason: `Need ${node.cost} SP (have ${this.availablePoints})` };
        }
        return { ok: true };
    },

    unlock (id: SkillId): { ok: boolean; message: string }
    {
        const check = this.canUnlock(id);
        if (!check.ok) { return { ok: false, message: check.reason ?? 'Cannot unlock' }; }

        const node = SKILL_BY_ID[id];
        social.setFlag(`${PREFIX}${id}`);
        if (node.active && !readActive())
        {
            writeActive(node.active.id);
        }
        // Auto-equip the first unlocked [B] Power Buff (or upgrade automatically from base Inner Focus)
        if (node.buffSkill)
        {
            const currentBuff = readBuff();
            if (!currentBuff || (currentBuff === 'focus_aura' && node.buffSkill !== 'focus_aura'))
            {
                writeBuff(node.buffSkill);
            }
        }
        emit();
        return { ok: true, message: `Unlocked ${node.name}!` };
    },

    get activeSkillId (): ActiveSkillId | null
    {
        return readActive();
    },

    get activeSkillDef (): SkillNodeDef | null
    {
        const id = readActive();
        return id ? SKILL_BY_ID[id] : null;
    },

    equipActive (id: ActiveSkillId): boolean
    {
        if (!this.has(id) || !SKILL_BY_ID[id]?.active) { return false; }
        writeActive(id);
        cooldownMs = 0;
        emit();
        return true;
    },

    get cooldownRemainingMs (): number
    {
        return Math.max(0, cooldownMs);
    },

    get activeBuffSkillId (): BuffSkillId | null
    {
        return readBuff();
    },

    get activeBuffSkillDef (): BuffSkillDef | null
    {
        const id = readBuff();
        return id ? BUFF_SKILLS[id] : null;
    },

    canUseBuff (id: BuffSkillId): boolean
    {
        const def = BUFF_SKILLS[id];
        return !!def && (!def.requiresSkill || this.has(def.requiresSkill));
    },

    equipBuff (id: BuffSkillId): boolean
    {
        if (!this.canUseBuff(id)) { return false; }
        writeBuff(id);
        buffCooldownMs = 0;
        emit();
        return true;
    },

    get buffCooldownRemainingMs (): number
    {
        return Math.max(0, buffCooldownMs);
    },

    startBuffCooldown (): boolean
    {
        const def = this.activeBuffSkillDef;
        if (!def || buffCooldownMs > 0) { return false; }
        buffCooldownMs = def.cooldownMs;
        emit();
        return true;
    },

    tick (deltaMs: number)
    {
        if (cooldownMs > 0)
        {
            cooldownMs = Math.max(0, cooldownMs - deltaMs);
        }
        if (buffCooldownMs > 0)
        {
            buffCooldownMs = Math.max(0, buffCooldownMs - deltaMs);
        }
    },

    reduceCooldown (ms: number)
    {
        if (cooldownMs > 0)
        {
            cooldownMs = Math.max(0, cooldownMs - ms);
        }
    },

    startActiveCooldown (): boolean
    {
        const def = this.activeSkillDef?.active;
        if (!def || cooldownMs > 0) { return false; }
        cooldownMs = def.cooldownMs;
        emit();
        return true;
    },

    /** Refund all unlocked skills for RESPEC_COST gold and unequip any newly-locked gear cleanly. */
    respec (): { ok: boolean; message: string }
    {
        if (this.spentPoints === 0) { return { ok: false, message: 'No skills to reset' }; }
        if (wallet.money < RESPEC_COST) { return { ok: false, message: `Need ${RESPEC_COST}g to reset skills` }; }

        wallet.earn(-RESPEC_COST);
        const snap = social.snapshot();
        const nextFlags = snap.flags.filter(
            f => !f.startsWith(PREFIX) && !f.startsWith(ACTIVE_PREFIX) && !f.startsWith(BUFF_PREFIX)
        );
        social.restore(nextFlags, snap.friends);
        cooldownMs = 0;
        buffCooldownMs = 0;
        buffs.clear();

        // Unequip any worn gear whose required skill was just refunded
        for (const slot of ['boots', 'ring'] as EquipSlot[])
        {
            const worn = equipment.get(slot);
            if (worn && !this.canUseItem(worn))
            {
                equipment.unequip(slot);
                hotbar.add(worn, 1);
            }
        }
        emit();
        return { ok: true, message: `Skill Tree reset! All ${this.availablePoints} SP refunded.` };
    },

    // ---------- SKILL-GATED ITEMS & TOOL UPGRADES ----------

    requiredSkillFor (itemId: string | undefined): SkillNodeDef | null
    {
        if (!itemId) { return null; }
        const skillId = ITEM_SKILL_GATE[itemId];
        return skillId ? SKILL_BY_ID[skillId] : null;
    },

    canUseItem (itemId: string | undefined): boolean
    {
        const req = this.requiredSkillFor(itemId);
        return !req || this.has(req.id);
    },

    gateReason (itemId: string | undefined): string | null
    {
        const req = this.requiredSkillFor(itemId);
        if (!req || this.has(req.id)) { return null; }
        return `🔒 Requires Skill: ${req.name} (Press [K] to unlock)`;
    },

    toolTierSkill (nextLevel: number): SkillNodeDef | null
    {
        if (nextLevel === 1 || nextLevel === 2 || nextLevel === 3)
        {
            return SKILL_BY_ID[TOOL_TIER_SKILL_ID[nextLevel]];
        }
        return null;
    },

    canUpgradeToolTo (nextLevel: number): boolean
    {
        const req = this.toolTierSkill(nextLevel);
        return !req || this.has(req.id);
    },

    goldToolSkill (): SkillNodeDef
    {
        return SKILL_BY_ID[GOLD_TOOL_SKILL_ID];
    },

    // ---------- DERIVED COMBAT & UTILITY MODIFIERS (NEVER DRIFT) ----------

    get defenseBonus (): number
    {
        return (this.has('warden_craft') ? 4 : 0) + (this.has('armor_smith') ? 4 : 0);
    },
    get extraFewerSwings (): number { return this.has('arcane_alchemist') ? 1 : 0; },
    get swordCooldownFactor (): number { return this.has('sword_mastery') ? 0.88 : 1; },
    get swordReachBonus (): number { return this.has('sword_mastery') ? 4 : 0; },
    get hasFinisherShockwave (): boolean { return this.has('iridium_edge'); },
    get hasVanguardSustain (): boolean { return this.has('crimson_vanguard'); },
    get arrowSpeedFactor (): number { return this.has('marksman_basics') ? 1.2 : 1; },
    get bowEnergyFactor (): number { return this.has('marksman_basics') ? 0.75 : 1; },
    get dodgeSpeedFactor (): number { return this.has('shadow_step') ? 1.25 : 1; },
    get hasPiercingCounter (): boolean { return this.has('shadow_step'); },
    get rangedCritBonus (): number { return this.has('deadeye_focus') ? 0.25 : 0; },
    get freeArrowChance (): number { return this.has('deadeye_focus') ? 0.35 : 0; },
    get watchtowerCooldownFactor (): number { return this.has('siege_architect') ? 0.7 : 1; },
    get barricadeDamageFactor (): number { return this.has('siege_architect') ? 1.5 : 1; },
    get potionPowerFactor (): number { return this.has('arcane_alchemist') ? 1.35 : 1; },
    get potionDurationFactor (): number { return this.has('arcane_alchemist') ? 1.5 : 1; },

    reset ()
    {
        cooldownMs = 0;
        buffCooldownMs = 0;
        const snap = social.snapshot();
        const nextFlags = snap.flags.filter(
            f => !f.startsWith(PREFIX) && !f.startsWith(ACTIVE_PREFIX) && !f.startsWith(BUFF_PREFIX) && !f.startsWith(BONUS_PREFIX)
        );
        social.restore(nextFlags, snap.friends);
        emit();
    },

    subscribe (listener: Listener): () => void
    {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
    },
};
